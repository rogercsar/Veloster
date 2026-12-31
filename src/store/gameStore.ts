import { create } from 'zustand';
import { CITIES_REGISTRY, VEHICLES_REGISTRY } from '../game/assetsRegistry';

export type GameScreen = 'menu' | 'garage' | 'leaderboard' | 'settings' | 'racing' | 'finished';
export type CameraMode = 'chase' | 'hood' | 'far';
export type GraphicsQuality = 'low' | 'medium' | 'high';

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
  currentCheckpoint: number;
  totalCheckpoints: number;
  distanceToNext: number;
  distanceToFinish: number;
  elapsedMs: number;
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
  selectedVehicleId: string;
  selectedCityId: string;
  unlockedVehicleIds: string[];
  cameraMode: CameraMode;
  isPaused: boolean;
  raceRunId: number;
  lastFinishTimeMs: number | null;
  settings: PlayerSettings;
  telemetry: TelemetryState;

  setScreen: (screen: GameScreen) => void;
  selectVehicle: (id: string) => void;
  selectCity: (id: string) => void;
  cycleCameraMode: () => void;
  togglePause: () => void;
  setPaused: (paused: boolean) => void;
  startRace: () => void;
  restartRace: () => void;
  finishRace: (elapsedMs: number) => void;
  updateSettings: (partial: Partial<PlayerSettings>) => void;
  updateTelemetry: (partial: Partial<TelemetryState>) => void;
}

const SETTINGS_STORAGE_KEY = 'veloster_settings_v1';

function loadSavedSettings(): PlayerSettings {
  const defaults: PlayerSettings = {
    playerName: 'Piloto',
    graphicsQuality: 'high',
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
  currentCheckpoint: 0,
  totalCheckpoints: 8,
  distanceToNext: 0,
  distanceToFinish: 0,
  elapsedMs: 0,
};

export const useGameStore = create<GameState>((set) => ({
  screen: 'menu',
  selectedVehicleId: VEHICLES_REGISTRY[0].id,
  selectedCityId: CITIES_REGISTRY[0].id,
  unlockedVehicleIds: VEHICLES_REGISTRY.filter((v) => v.unlockedByDefault).map((v) => v.id),
  cameraMode: 'chase',
  isPaused: false,
  raceRunId: 1,
  lastFinishTimeMs: null,
  settings: loadSavedSettings(),
  telemetry: INITIAL_TELEMETRY,

  setScreen: (screen) => set({ screen, isPaused: false }),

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

  startRace: () =>
    set((state) => ({
      screen: 'racing',
      isPaused: false,
      raceRunId: state.raceRunId + 1,
      lastFinishTimeMs: null,
      telemetry: { ...INITIAL_TELEMETRY },
    })),

  restartRace: () =>
    set((state) => ({
      screen: 'racing',
      isPaused: false,
      raceRunId: state.raceRunId + 1,
      lastFinishTimeMs: null,
      telemetry: { ...INITIAL_TELEMETRY },
    })),

  finishRace: (elapsedMs) =>
    set({
      screen: 'finished',
      isPaused: false,
      lastFinishTimeMs: elapsedMs,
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
