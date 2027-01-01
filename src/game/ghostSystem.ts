export interface GhostFrame {
  t: number; // elapsed seconds
  x: number;
  z: number;
  h: number; // heading radians
}

export interface SavedGhostRun {
  cityId: string;
  vehicleId: string;
  timeMs: number;
  frames: GhostFrame[];
}

const GHOST_PREFIX = 'veloster_ghost_v1_';

export function loadGhostForCity(cityId: string): SavedGhostRun | null {
  try {
    const raw = localStorage.getItem(`${GHOST_PREFIX}${cityId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedGhostRun;
    return parsed && Array.isArray(parsed.frames) && parsed.frames.length > 2 ? parsed : null;
  } catch {
    return null;
  }
}

export function saveGhostIfBest(run: SavedGhostRun): boolean {
  const existing = loadGhostForCity(run.cityId);
  if (existing && existing.timeMs <= run.timeMs) return false;
  try {
    // Round coordinates to keep localStorage payload lean
    const compact: SavedGhostRun = {
      ...run,
      frames: run.frames.map((f) => ({
        t: +f.t.toFixed(2),
        x: +f.x.toFixed(2),
        z: +f.z.toFixed(2),
        h: +f.h.toFixed(3),
      })),
    };
    localStorage.setItem(`${GHOST_PREFIX}${run.cityId}`, JSON.stringify(compact));
    return true;
  } catch {
    return false;
  }
}

/** Interpolates ghost position & heading at elapsed time tSec */
export function sampleGhostFrame(
  frames: GhostFrame[],
  tSec: number
): { x: number; z: number; h: number } | null {
  if (frames.length === 0) return null;
  if (tSec <= frames[0].t) return frames[0];
  const last = frames[frames.length - 1];
  if (tSec >= last.t) return last;

  // Binary search for bracketing frames
  let lo = 0;
  let hi = frames.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (frames[mid].t <= tSec) lo = mid;
    else hi = mid;
  }

  const a = frames[lo];
  const b = frames[hi];
  const span = Math.max(0.001, b.t - a.t);
  const alpha = Math.max(0, Math.min(1, (tSec - a.t) / span));

  let dh = b.h - a.h;
  while (dh > Math.PI) dh -= Math.PI * 2;
  while (dh < -Math.PI) dh += Math.PI * 2;

  return {
    x: a.x + (b.x - a.x) * alpha,
    z: a.z + (b.z - a.z) * alpha,
    h: a.h + dh * alpha,
  };
}
