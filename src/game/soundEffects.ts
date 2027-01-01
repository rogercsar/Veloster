import { useGameStore } from '../store/gameStore';

let audioCtx: AudioContext | null = null;
let lastHornTime = 0;
let lastClickTime = 0;
let lastSnarlTime = 0;
let lastCrashTime = 0;
let lastScreamTime = 0;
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

/** Plays the official intro.mp3 music during the Loading Screen. */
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

/** Crisp futuristic racing UI button click sound */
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

/** Metallic arcade collision impact thud + scrape */
export function playCollisionSound(intensity = 0.7): void {
  if (!useGameStore.getState().settings.soundEnabled) return;
  const nowMs = performance.now();
  if (nowMs - lastCrashTime < 220) return;
  lastCrashTime = nowMs;

  const ctx = getAudioContext();
  if (!ctx || ctx.state !== 'running') return;

  const now = ctx.currentTime;
  const clamped = Math.max(0.25, Math.min(1, intensity));

  // Low punch thud
  const thud = ctx.createOscillator();
  const thudGain = ctx.createGain();
  thud.type = 'sine';
  thud.frequency.setValueAtTime(140 * clamped + 50, now);
  thud.frequency.exponentialRampToValueAtTime(32, now + 0.18);
  thudGain.gain.setValueAtTime(0.28 * clamped, now);
  thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
  thud.connect(thudGain);
  thudGain.connect(ctx.destination);
  thud.start(now);
  thud.stop(now + 0.24);

  // Short noise burst for metal crunch
  const bufferSize = Math.floor(ctx.sampleRate * 0.16);
  const noiseBuf = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = noiseBuf.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.35));
  }
  const noise = ctx.createBufferSource();
  noise.buffer = noiseBuf;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(1100, now);
  const nGain = ctx.createGain();
  nGain.gain.setValueAtTime(0.22 * clamped, now);
  nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
  noise.connect(filter);
  filter.connect(nGain);
  nGain.connect(ctx.destination);
  noise.start(now);
}

/** Crisp uplifting chime when crossing a checkpoint */
export function playCheckpointChime(): void {
  if (!useGameStore.getState().settings.soundEnabled) return;
  const ctx = getAudioContext();
  if (!ctx || ctx.state !== 'running') return;
  const now = ctx.currentTime;
  [587.33, 880].forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now + i * 0.06);
    g.gain.setValueAtTime(0.001, now + i * 0.06);
    g.gain.exponentialRampToValueAtTime(0.11, now + i * 0.06 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.06 + 0.22);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now + i * 0.06);
    osc.stop(now + i * 0.06 + 0.24);
  });
}

/** Celebratory chord when crossing the Finish Line */
export function playFinishFanfare(): void {
  if (!useGameStore.getState().settings.soundEnabled) return;
  const ctx = getAudioContext();
  if (!ctx || ctx.state !== 'running') return;
  const now = ctx.currentTime;
  [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now + i * 0.07);
    g.gain.setValueAtTime(0.001, now + i * 0.07);
    g.gain.exponentialRampToValueAtTime(0.12, now + i * 0.07 + 0.03);
    g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.07 + 0.55);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now + i * 0.07);
    osc.stop(now + i * 0.07 + 0.6);
  });
}

/** Plays a short expressive arcade panic shout/scream when a pedestrian dodges or gets hit */
export function playPedestrianScream(pitchOffset = 1.0): void {
  if (!useGameStore.getState().settings.soundEnabled) return;
  const nowMs = performance.now();
  if (nowMs - lastScreamTime < 650) return;
  lastScreamTime = nowMs;

  const ctx = getAudioContext();
  if (!ctx || ctx.state !== 'running') return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const formant = ctx.createBiquadFilter();
  const gain = ctx.createGain();

  osc.type = 'sawtooth';
  const base = 440 * Math.max(0.75, Math.min(1.45, pitchOffset));
  osc.frequency.setValueAtTime(base, now);
  osc.frequency.exponentialRampToValueAtTime(base * 1.48, now + 0.11);
  osc.frequency.exponentialRampToValueAtTime(base * 0.85, now + 0.34);

  formant.type = 'bandpass';
  formant.frequency.setValueAtTime(1150 * pitchOffset, now);
  formant.Q.setValueAtTime(3.2, now);

  gain.gain.setValueAtTime(0.001, now);
  gain.gain.exponentialRampToValueAtTime(0.16, now + 0.03);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);

  osc.connect(formant);
  formant.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.38);
}

/** Plays the real car_horn.wav sample when a traffic driver brakes for the player */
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
 * - Web Audio filtered tire-screech node activated smoothly during Drift
 */
class RaceAudioEngine {
  private engineAudio: HTMLAudioElement | null = null;
  private cityAmbientAudio: HTMLAudioElement | null = null;
  private driftOsc: OscillatorNode | null = null;
  private driftGain: GainNode | null = null;
  private active = false;

  private ensureDriftNode(): void {
    if (this.driftGain) return;
    const ctx = getAudioContext();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(980, ctx.currentTime);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1650, ctx.currentTime);
    filter.Q.setValueAtTime(5.5, ctx.currentTime);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, ctx.currentTime);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    this.driftOsc = osc;
    this.driftGain = gain;
  }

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

  update(
    rpm: number,
    speedKmh: number,
    isAccelerating: boolean,
    isNitro: boolean,
    isDrifting = false
  ): void {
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

    // Smooth tire screech during drift
    if (isDrifting && speedKmh > 40) {
      this.ensureDriftNode();
      const ctx = getAudioContext();
      if (ctx && this.driftGain && this.driftOsc) {
        this.driftOsc.frequency.setTargetAtTime(880 + Math.min(450, speedKmh * 1.4), ctx.currentTime, 0.08);
        this.driftGain.gain.setTargetAtTime(0.045, ctx.currentTime, 0.06);
      }
    } else if (this.driftGain) {
      const ctx = getAudioContext();
      if (ctx) this.driftGain.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
    }
  }

  pause(): void {
    this.engineAudio?.pause();
    this.cityAmbientAudio?.pause();
    if (this.driftGain && audioCtx) {
      this.driftGain.gain.setTargetAtTime(0, audioCtx.currentTime, 0.03);
    }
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
    if (this.driftGain && audioCtx) {
      this.driftGain.gain.setTargetAtTime(0, audioCtx.currentTime, 0.03);
    }
  }
}

export const raceAudioEngine = new RaceAudioEngine();
