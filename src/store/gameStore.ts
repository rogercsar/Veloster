import { create } from 'zustand';
import { CITIES_REGISTRY, VEHICLES_REGISTRY } from '../game/assetsRegistry';

export type GameScreen =
  | 'menu'
  | 'mode-select'
  | 'multiplayer'
  | 'garage'
  | 'leaderboard'
  | 'settings'
  | 'racing'
  | 'finished';
export type GameMode = 'career' | 'vs-ai' | 'practice' | 'p2p';
export type CameraMode = 'chase' | 'hood' | 'far';
export type GraphicsQuality = 'low' | 'medium' | 'high';

export type UpcomingTurn = 'left' | 'right' | 'straight' | 'finish' | null;

export interface TelemetryState {
  speedKmh: number;
  rpm: number; // 0 - 1
  gear: number; // -1 (R), 1..6
  nitro: number; // 0 - 100
  isNitroActive: boolean;
  isDrifting: boolean;
  position: [number, number, number];
  heading: number; // radians
  offRoute: boolean;
  /** Relative angle in radians from car forward to next checkpoint */
  offRouteArrowAngle: number;
  upcomingTurn: UpcomingTurn;
  currentCheckpoint: number;
  totalCheckpoints: number;
  distanceToNext: number;
  distanceToFinish: number;
  elapsedMs: number;
  racePosition: number;
  totalRacers: number;
}

export interface PlayerSettings {
  playerName: string;
  graphicsQuality: GraphicsQuality;
  steeringSensitivity: number; // 0.5 - 1.5
  showMinimap: boolean;
  soundEnabled: boolean;
}

interface GameState {
  screen: GameScreen;
  gameMode: GameMode;
  selectedVehicleId: string;
  selectedCityId: string;
  unlockedVehicleIds: string[];
  careerCompletedCities: string[];
  cameraMode: CameraMode;
  isPaused: boolean;
  countdownActive: boolean;
  raceRunId: number;
  lastFinishTimeMs: number | null;
  lastRacePosition: number;
  settings: PlayerSettings;
  telemetry: TelemetryState;

  setScreen: (screen: GameScreen) => void;
  setGameMode: (mode: GameMode) => void;
  selectVehicle: (id: string) => void;
  selectCity: (id: string) => void;
  cycleCameraMode: () => void;
  togglePause: () => void;
  setPaused: (paused: boolean) => void;
  finishCountdown: () => void;
  startRace: (mode?: GameMode, cityIdOverride?: string) => void;
  restartRace: () => void;
  finishRace: (elapsedMs: number, position: number) => void;
  updateSettings: (partial: Partial<PlayerSettings>) => void;
  updateTelemetry: (partial: Partial<TelemetryState>) => void;
}

const SETTINGS_STORAGE_KEY = 'veloster_settings_v1';
const CAREER_STORAGE_KEY = 'veloster_career_v1';

function detectMobileDefaultQuality(): GraphicsQuality {
  if (typeof window === 'undefined') return 'high';
  const coarse = window.matchMedia?.('(pointer: coarse)').matches;
  const mobileUa = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
  return coarse || mobileUa ? 'low' : 'high';
}

function loadSavedSettings(): PlayerSettings {
  const defaults: PlayerSettings = {
    playerName: 'Piloto',
    graphicsQuality: detectMobileDefaultQuality(),
    steeringSensitivity: 1.0,
    showMinimap: true,
    soundEnabled: true,
  };
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return defaults;
    return { ...defaults, ...JSON.parse(raw) };
  } catch {
    return defaults;
  }
}

function loadCareerProgress(): string[] {
  try {
    const raw = localStorage.getItem(CAREER_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveCareerProgress(completed: string[]): void {
  try {
    localStorage.setItem(CAREER_STORAGE_KEY, JSON.stringify(completed));
  } catch {
    // ignore quota errors
  }
}

const INITIAL_TELEMETRY: TelemetryState = {
  speedKmh: 0,
  rpm: 0.12,
  gear: 1,
  nitro: 100,
  isNitroActive: false,
  isDrifting: false,
  position: [0, 0, 0],
  heading: 0,
  offRoute: false,
  offRouteArrowAngle: 0,
  upcomingTurn: null,
  currentCheckpoint: 0,
  totalCheckpoints: 8,
  distanceToNext: 0,
  distanceToFinish: 0,
  elapsedMs: 0,
  racePosition: 1,
  totalRacers: 1,
};

export const useGameStore = create<GameState>((set) => ({
  screen: 'menu',
  gameMode: 'career',
  selectedVehicleId: VEHICLES_REGISTRY[0].id,
  selectedCityId: CITIES_REGISTRY[0].id,
  unlockedVehicleIds: VEHICLES_REGISTRY.filter((v) => v.unlockedByDefault).map((v) => v.id),
  careerCompletedCities: loadCareerProgress(),
  cameraMode: 'chase',
  isPaused: false,
  countdownActive: false,
  raceRunId: 1,
  lastFinishTimeMs: null,
  lastRacePosition: 1,
  settings: loadSavedSettings(),
  telemetry: INITIAL_TELEMETRY,

  setScreen: (screen) => set({ screen, isPaused: false }),

  setGameMode: (gameMode) => set({ gameMode }),

  selectVehicle: (selectedVehicleId) => set({ selectedVehicleId }),

  selectCity: (selectedCityId) => set({ selectedCityId }),

  cycleCameraMode: () =>
    set((state) => {
      const order: CameraMode[] = ['chase', 'far', 'hood'];
      const next = order[(order.indexOf(state.cameraMode) + 1) % order.length];
      return { cameraMode: next };
    }),

  togglePause: () =>
    set((state) => (state.screen === 'racing' ? { isPaused: !state.isPaused } : state)),

  setPaused: (isPaused) => set({ isPaused }),

  finishCountdown: () => set({ countdownActive: false }),

  startRace: (mode, cityIdOverride) =>
    set((state) => {
      const activeMode = mode ?? state.gameMode;
      const totalRacers =
        activeMode === 'vs-ai' ? 3 : activeMode === 'career' || activeMode === 'p2p' ? 2 : 1;
      return {
        screen: 'racing',
        gameMode: activeMode,
        selectedCityId: cityIdOverride ?? state.selectedCityId,
        isPaused: false,
        countdownActive: true,
        raceRunId: state.raceRunId + 1,
        lastFinishTimeMs: null,
        lastRacePosition: 1,
        telemetry: { ...INITIAL_TELEMETRY, racePosition: totalRacers, totalRacers },
      };
    }),

  restartRace: () =>
    set((state) => {
      const totalRacers =
        state.gameMode === 'vs-ai'
          ? 3
          : state.gameMode === 'career' || state.gameMode === 'p2p'
            ? 2
            : 1;
      return {
        screen: 'racing',
        isPaused: false,
        countdownActive: true,
        raceRunId: state.raceRunId + 1,
        lastFinishTimeMs: null,
        lastRacePosition: 1,
        telemetry: { ...INITIAL_TELEMETRY, racePosition: totalRacers, totalRacers },
      };
    }),

  finishRace: (elapsedMs, position) =>
    set((state) => {
      let nextCompleted = state.careerCompletedCities;
      if (
        state.gameMode === 'career' &&
        position === 1 &&
        !state.careerCompletedCities.includes(state.selectedCityId)
      ) {
        nextCompleted = [...state.careerCompletedCities, state.selectedCityId];
        saveCareerProgress(nextCompleted);
      }
      return {
        screen: 'finished',
        isPaused: false,
        lastFinishTimeMs: elapsedMs,
        lastRacePosition: position,
        careerCompletedCities: nextCompleted,
      };
    }),

  updateSettings: (partial) =>
    set((state) => {
      const next = { ...state.settings, ...partial };
      try {
        localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      return { settings: next };
    }),

  updateTelemetry: (partial) =>
    set((state) => ({
      telemetry: { ...state.telemetry, ...partial },
    })),
}));
