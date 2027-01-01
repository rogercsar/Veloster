import { create } from 'zustand';
import { CITIES_REGISTRY, VEHICLES_REGISTRY, type VehicleStats } from '../game/assetsRegistry';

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
export type MedalTier = 'gold' | 'silver' | 'bronze';

export interface VehicleUpgrades {
  engine: number; // 0..3
  handling: number; // 0..3
  nitro: number; // 0..3
}

export const NEON_PALETTE = [
  '#ff7a18',
  '#38bdf8',
  '#eab308',
  '#f43f5e',
  '#22c55e',
  '#a855f7',
  '#ffffff',
];

/** Unlock prices (first 4 vehicles are free; faster supercars unlock with race credits) */
export const VEHICLE_PRICES: Record<string, number> = {
  'classic-rally-car': 0,
  'touring-race-car': 0,
  'touring-race-sedan': 0,
  'vintage-touring-coupe': 0,
  'stock-pickup-racer': 1200,
  'vintage-stock-car': 1800,
  'race-pace-car': 2500,
  'oval-stock-car': 3200,
  'gt-endurance-car': 4200,
  'american-v8-supercar': 6000,
};

export const UPGRADE_COSTS = [800, 1600, 2800];

export interface TelemetryState {
  speedKmh: number;
  rpm: number;
  gear: number;
  nitro: number;
  isNitroActive: boolean;
  isDrifting: boolean;
  position: [number, number, number];
  heading: number;
  offRoute: boolean;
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
  steeringSensitivity: number;
  showMinimap: boolean;
  soundEnabled: boolean;
}

interface PersistedProfile {
  credits: number;
  unlockedVehicleIds: string[];
  careerCompletedCities: string[];
  careerMedals: Record<string, MedalTier>;
  neonColors: Record<string, string>;
  upgrades: Record<string, VehicleUpgrades>;
}

interface GameState {
  screen: GameScreen;
  gameMode: GameMode;
  selectedVehicleId: string;
  selectedCityId: string;
  credits: number;
  unlockedVehicleIds: string[];
  careerCompletedCities: string[];
  careerMedals: Record<string, MedalTier>;
  neonColors: Record<string, string>;
  upgrades: Record<string, VehicleUpgrades>;
  cameraMode: CameraMode;
  isPaused: boolean;
  countdownActive: boolean;
  raceRunId: number;
  lastFinishTimeMs: number | null;
  lastRacePosition: number;
  lastCreditsEarned: number;
  lastMedal: MedalTier | null;
  lastNewGhostRecord: boolean;
  pendingInviteRoom: string | null;
  settings: PlayerSettings;
  telemetry: TelemetryState;

  setScreen: (screen: GameScreen) => void;
  setGameMode: (mode: GameMode) => void;
  setPendingInviteRoom: (code: string | null) => void;
  selectVehicle: (id: string) => void;
  selectCity: (id: string) => void;
  unlockVehicle: (id: string) => boolean;
  buyUpgrade: (vehicleId: string, stat: keyof VehicleUpgrades) => boolean;
  setVehicleNeonColor: (vehicleId: string, color: string) => void;
  cycleCameraMode: () => void;
  togglePause: () => void;
  setPaused: (paused: boolean) => void;
  finishCountdown: () => void;
  startRace: (mode?: GameMode, cityIdOverride?: string) => void;
  restartRace: () => void;
  finishRace: (elapsedMs: number, position: number, isNewGhostRecord?: boolean) => void;
  updateSettings: (partial: Partial<PlayerSettings>) => void;
  updateTelemetry: (partial: Partial<TelemetryState>) => void;
}

const SETTINGS_STORAGE_KEY = 'veloster_settings_v1';
const PROFILE_STORAGE_KEY = 'veloster_profile_v2';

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

const DEFAULT_UNLOCKED = Object.entries(VEHICLE_PRICES)
  .filter(([, price]) => price === 0)
  .map(([id]) => id);

function loadProfile(): PersistedProfile {
  const defaults: PersistedProfile = {
    credits: 1500,
    unlockedVehicleIds: DEFAULT_UNLOCKED,
    careerCompletedCities: [],
    careerMedals: {},
    neonColors: {},
    upgrades: {},
  };
  try {
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<PersistedProfile>;
    return {
      credits: typeof parsed.credits === 'number' ? parsed.credits : defaults.credits,
      unlockedVehicleIds: Array.isArray(parsed.unlockedVehicleIds)
        ? Array.from(new Set([...DEFAULT_UNLOCKED, ...parsed.unlockedVehicleIds]))
        : defaults.unlockedVehicleIds,
      careerCompletedCities: Array.isArray(parsed.careerCompletedCities)
        ? parsed.careerCompletedCities
        : [],
      careerMedals: parsed.careerMedals ?? {},
      neonColors: parsed.neonColors ?? {},
      upgrades: parsed.upgrades ?? {},
    };
  } catch {
    return defaults;
  }
}

function saveProfile(p: PersistedProfile): void {
  try {
    localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(p));
  } catch {
    // ignore storage quota
  }
}

export function getEffectiveVehicleStats(
  base: VehicleStats,
  upg?: VehicleUpgrades
): VehicleStats {
  const e = upg?.engine ?? 0;
  const h = upg?.handling ?? 0;
  const n = upg?.nitro ?? 0;
  return {
    topSpeedKmh: base.topSpeedKmh + e * 10,
    acceleration: Math.min(100, base.acceleration + e * 4),
    handling: Math.min(100, base.handling + h * 4),
    nitroPower: Math.min(100, base.nitroPower + n * 4),
  };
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

const initialProfile = loadProfile();
const defaultVehicleId =
  initialProfile.unlockedVehicleIds.includes('touring-race-car')
    ? 'touring-race-car'
    : VEHICLES_REGISTRY[0].id;

export const useGameStore = create<GameState>((set, get) => ({
  screen: 'menu',
  gameMode: 'career',
  selectedVehicleId: defaultVehicleId,
  selectedCityId: CITIES_REGISTRY[0].id,
  credits: initialProfile.credits,
  unlockedVehicleIds: initialProfile.unlockedVehicleIds,
  careerCompletedCities: initialProfile.careerCompletedCities,
  careerMedals: initialProfile.careerMedals,
  neonColors: initialProfile.neonColors,
  upgrades: initialProfile.upgrades,
  cameraMode: 'chase',
  isPaused: false,
  countdownActive: false,
  raceRunId: 1,
  lastFinishTimeMs: null,
  lastRacePosition: 1,
  lastCreditsEarned: 0,
  lastMedal: null,
  lastNewGhostRecord: false,
  pendingInviteRoom: null,
  settings: loadSavedSettings(),
  telemetry: INITIAL_TELEMETRY,

  setScreen: (screen) => set({ screen, isPaused: false }),

  setGameMode: (gameMode) => set({ gameMode }),

  setPendingInviteRoom: (pendingInviteRoom) => set({ pendingInviteRoom }),

  selectVehicle: (selectedVehicleId) => set({ selectedVehicleId }),

  selectCity: (selectedCityId) => set({ selectedCityId }),

  unlockVehicle: (id) => {
    const state = get();
    if (state.unlockedVehicleIds.includes(id)) return true;
    const price = VEHICLE_PRICES[id] ?? 0;
    if (state.credits < price) return false;
    const nextUnlocked = [...state.unlockedVehicleIds, id];
    const nextCredits = state.credits - price;
    saveProfile({
      credits: nextCredits,
      unlockedVehicleIds: nextUnlocked,
      careerCompletedCities: state.careerCompletedCities,
      careerMedals: state.careerMedals,
      neonColors: state.neonColors,
      upgrades: state.upgrades,
    });
    set({ credits: nextCredits, unlockedVehicleIds: nextUnlocked, selectedVehicleId: id });
    return true;
  },

  buyUpgrade: (vehicleId, stat) => {
    const state = get();
    const current = state.upgrades[vehicleId] ?? { engine: 0, handling: 0, nitro: 0 };
    const level = current[stat];
    if (level >= 3) return false;
    const cost = UPGRADE_COSTS[level];
    if (state.credits < cost) return false;
    const nextUpgrades = {
      ...state.upgrades,
      [vehicleId]: { ...current, [stat]: level + 1 },
    };
    const nextCredits = state.credits - cost;
    saveProfile({
      credits: nextCredits,
      unlockedVehicleIds: state.unlockedVehicleIds,
      careerCompletedCities: state.careerCompletedCities,
      careerMedals: state.careerMedals,
      neonColors: state.neonColors,
      upgrades: nextUpgrades,
    });
    set({ credits: nextCredits, upgrades: nextUpgrades });
    return true;
  },

  setVehicleNeonColor: (vehicleId, color) => {
    const state = get();
    const nextNeon = { ...state.neonColors, [vehicleId]: color };
    saveProfile({
      credits: state.credits,
      unlockedVehicleIds: state.unlockedVehicleIds,
      careerCompletedCities: state.careerCompletedCities,
      careerMedals: state.careerMedals,
      neonColors: nextNeon,
      upgrades: state.upgrades,
    });
    set({ neonColors: nextNeon });
  },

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
      // Ensure player launches with an unlocked vehicle
      const safeVehicleId = state.unlockedVehicleIds.includes(state.selectedVehicleId)
        ? state.selectedVehicleId
        : state.unlockedVehicleIds[0] ?? VEHICLES_REGISTRY[0].id;

      return {
        screen: 'racing',
        gameMode: activeMode,
        selectedVehicleId: safeVehicleId,
        selectedCityId: cityIdOverride ?? state.selectedCityId,
        isPaused: false,
        countdownActive: true,
        raceRunId: state.raceRunId + 1,
        lastFinishTimeMs: null,
        lastRacePosition: 1,
        lastCreditsEarned: 0,
        lastMedal: null,
        lastNewGhostRecord: false,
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
        lastCreditsEarned: 0,
        lastMedal: null,
        lastNewGhostRecord: false,
        telemetry: { ...INITIAL_TELEMETRY, racePosition: totalRacers, totalRacers },
      };
    }),

  finishRace: (elapsedMs, position, isNewGhostRecord = false) =>
    set((state) => {
      // Calculate Medal & Credits Reward
      const medal: MedalTier =
        elapsedMs < 52000 ? 'gold' : elapsedMs < 68000 ? 'silver' : 'bronze';
      const baseReward =
        state.gameMode === 'practice'
          ? 350
          : position === 1
            ? 1400
            : position === 2
              ? 850
              : 500;
      const medalBonus = medal === 'gold' ? 500 : medal === 'silver' ? 250 : 100;
      const earned = baseReward + medalBonus;

      let nextCompleted = state.careerCompletedCities;
      if (
        state.gameMode === 'career' &&
        position === 1 &&
        !state.careerCompletedCities.includes(state.selectedCityId)
      ) {
        nextCompleted = [...state.careerCompletedCities, state.selectedCityId];
      }

      const prevMedal = state.careerMedals[state.selectedCityId];
      const rankOrder: Record<MedalTier, number> = { bronze: 1, silver: 2, gold: 3 };
      const bestMedal =
        !prevMedal || rankOrder[medal] > rankOrder[prevMedal] ? medal : prevMedal;
      const nextMedals = { ...state.careerMedals, [state.selectedCityId]: bestMedal };
      const nextCredits = state.credits + earned;

      saveProfile({
        credits: nextCredits,
        unlockedVehicleIds: state.unlockedVehicleIds,
        careerCompletedCities: nextCompleted,
        careerMedals: nextMedals,
        neonColors: state.neonColors,
        upgrades: state.upgrades,
      });

      return {
        screen: 'finished',
        isPaused: false,
        credits: nextCredits,
        lastFinishTimeMs: elapsedMs,
        lastRacePosition: position,
        lastCreditsEarned: earned,
        lastMedal: medal,
        lastNewGhostRecord: isNewGhostRecord,
        careerCompletedCities: nextCompleted,
        careerMedals: nextMedals,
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
