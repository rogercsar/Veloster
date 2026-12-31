import { useGameStore } from '../store/gameStore';

let audioCtx: AudioContext | null = null;
let lastHornTime = 0;
let lastClickTime = 0;
let lastSnarlTime = 0;
let startupPlayed = false;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (Ctx) audioCtx = new Ctx();
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    void audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

let introAudio: HTMLAudioElement | null = null;
let introUnlockCleanup: (() => void) | null = null;

/**
 * Plays the official intro.mp3 music during the Loading Screen.
 * If browser autoplay policy blocks initial audio, unlocks immediately on the first gesture.
 */
export function playStartupIntroSound(): void {
  if (startupPlayed || !useGameStore.getState().settings.soundEnabled) return;
  startupPlayed = true;

  try {
    introAudio = new Audio('./sounds/intro.mp3');
    introAudio.volume = 0.55;
    introAudio.play().catch(() => {
      const unlock = () => {
        if (introAudio && introAudio.paused && introAudio.volume > 0) {
          void introAudio.play().catch(() => {});
        }
        cleanup();
      };
      const cleanup = () => {
        window.removeEventListener('pointerdown', unlock);
        window.removeEventListener('keydown', unlock);
        introUnlockCleanup = null;
      };
      introUnlockCleanup = cleanup;
      window.addEventListener('pointerdown', unlock, { once: true });
      window.addEventListener('keydown', unlock, { once: true });
    });
  } catch {
    // ignore playback errors
  }
}

/** Smoothly fades out and stops intro.mp3 when entering the Main Menu */
export function stopStartupIntroSound(): void {
  if (introUnlockCleanup) {
    introUnlockCleanup();
  }
  const audio = introAudio;
  if (!audio) return;
  introAudio = null;

  if (audio.paused) return;
  const startVol = audio.volume;
  const steps = 10;
  let step = 0;
  const interval = window.setInterval(() => {
    step++;
    audio.volume = Math.max(0, startVol * (1 - step / steps));
    if (step >= steps) {
      window.clearInterval(interval);
      audio.pause();
      audio.currentTime = 0;
    }
  }, 35);
}

/**
 * Crisp, tactile futuristic racing UI button click sound.
 */
export function playUiClick(): void {
  if (!useGameStore.getState().settings.soundEnabled) return;
  const nowMs = performance.now();
  if (nowMs - lastClickTime < 45) return;
  lastClickTime = nowMs;

  const ctx = getAudioContext();
  if (!ctx || ctx.state !== 'running') return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = 'triangle';
  osc.frequency.setValueAtTime(760, now);
  osc.frequency.exponentialRampToValueAtTime(340, now + 0.055);

  gain.gain.setValueAtTime(0.09, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.065);
}

/**
 * Plays the real car_horn.wav sample when a traffic driver brakes for the player.
 */
export function playCarHorn(pitchOffset = 1.0): void {
  if (!useGameStore.getState().settings.soundEnabled) return;
  const nowMs = performance.now();
  if (nowMs - lastHornTime < 600) return;
  lastHornTime = nowMs;

  try {
    const horn = new Audio('./sounds/car_horn.wav');
    horn.volume = 0.42;
    horn.playbackRate = Math.max(0.8, Math.min(1.25, pitchOffset));
    void horn.play().catch(() => {});
  } catch {
    // ignore playback errors
  }
}

/** Plays the race start countdown_321_go.mp3 sample */
export function playRaceStartCountdown(): void {
  if (!useGameStore.getState().settings.soundEnabled) return;
  try {
    const audio = new Audio('./sounds/countdown_321_go.mp3');
    audio.volume = 0.45;
    void audio.play().catch(() => {});
  } catch {
    // ignore
  }
}

/** Plays the beast_snarl.mp3 sample when activating Nitro */
export function playNitroSnarl(): void {
  if (!useGameStore.getState().settings.soundEnabled) return;
  const nowMs = performance.now();
  if (nowMs - lastSnarlTime < 1400) return;
  lastSnarlTime = nowMs;
  try {
    const audio = new Audio('./sounds/beast_snarl.mp3');
    audio.volume = 0.35;
    void audio.play().catch(() => {});
  } catch {
    // ignore
  }
}

/**
 * Continuous race audio controller:
 * - beast_growl.mp3 looped with real-time RPM pitch & throttle volume modulation
 * - city_traffic_loop.mp3 looped softly as urban ambient bed
 */
class RaceAudioEngine {
  private engineAudio: HTMLAudioElement | null = null;
  private cityAmbientAudio: HTMLAudioElement | null = null;
  private active = false;

  start(): void {
    if (!useGameStore.getState().settings.soundEnabled) {
      this.stop();
      return;
    }
    if (!this.engineAudio) {
      this.engineAudio = new Audio('./sounds/beast_growl.mp3');
      this.engineAudio.loop = true;
      this.engineAudio.volume = 0.08;
    }
    if (!this.cityAmbientAudio) {
      this.cityAmbientAudio = new Audio('./sounds/city_traffic_loop.mp3');
      this.cityAmbientAudio.loop = true;
      this.cityAmbientAudio.volume = 0.16;
    }
    this.active = true;
    void this.engineAudio.play().catch(() => {});
    void this.cityAmbientAudio.play().catch(() => {});
  }

  update(rpm: number, speedKmh: number, isAccelerating: boolean, isNitro: boolean): void {
    const enabled = useGameStore.getState().settings.soundEnabled;
    if (!enabled) {
      if (this.active) this.stop();
      return;
    }
    if (!this.active) this.start();

    if (this.engineAudio) {
      if (this.engineAudio.paused) {
        void this.engineAudio.play().catch(() => {});
      }
      const speedNorm = Math.min(1, speedKmh / 280);
      const targetRate = 0.72 + rpm * 0.75 + speedNorm * 0.35 + (isNitro ? 0.22 : 0);
      const targetVol = isNitro
        ? 0.42
        : isAccelerating
          ? 0.18 + rpm * 0.22
          : 0.06 + speedNorm * 0.1;

      this.engineAudio.playbackRate = Math.max(0.65, Math.min(2.1, targetRate));
      this.engineAudio.volume = Math.max(0.04, Math.min(0.45, targetVol));
    }

    if (this.cityAmbientAudio && this.cityAmbientAudio.paused) {
      void this.cityAmbientAudio.play().catch(() => {});
    }
  }

  pause(): void {
    this.engineAudio?.pause();
    this.cityAmbientAudio?.pause();
  }

  stop(): void {
    this.active = false;
    if (this.engineAudio) {
      this.engineAudio.pause();
      this.engineAudio.currentTime = 0;
    }
    if (this.cityAmbientAudio) {
      this.cityAmbientAudio.pause();
      this.cityAmbientAudio.currentTime = 0;
    }
  }
}

export const raceAudioEngine = new RaceAudioEngine();
