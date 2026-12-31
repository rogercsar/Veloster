import { useGameStore } from '../store/gameStore';

let audioCtx: AudioContext | null = null;
let lastHornTime = 0;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (Ctx) audioCtx = new Ctx();
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    void audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

/**
 * Plays a realistic dual-tone urban car horn (F#4 + A#4 chord) using Web Audio API.
 * Throttled so multiple cars never cause audio clipping.
 */
export function playCarHorn(pitchOffset = 1.0): void {
  if (!useGameStore.getState().settings.soundEnabled) return;
  const nowMs = performance.now();
  if (nowMs - lastHornTime < 450) return;
  lastHornTime = nowMs;

  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const duration = 0.42;

  const master = ctx.createGain();
  master.gain.setValueAtTime(0.001, now);
  master.gain.exponentialRampToValueAtTime(0.14, now + 0.03);
  master.gain.setValueAtTime(0.13, now + duration - 0.08);
  master.gain.exponentialRampToValueAtTime(0.001, now + duration);

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(950 * pitchOffset, now);
  filter.Q.setValueAtTime(1.4, now);

  master.connect(filter);
  filter.connect(ctx.destination);

  // Dual-tone car horn oscillators (classic 400Hz + 500Hz major third)
  for (const freq of [395 * pitchOffset, 495 * pitchOffset]) {
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, now);
    osc.connect(master);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }
}
