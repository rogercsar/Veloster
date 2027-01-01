import { useCallback, useEffect, useRef, useState } from 'react';
import { resetTouchControls, touchControlState } from '../../game/controls';
import { useIsMobileDevice } from '../../lib/formatters';
import { useGameStore } from '../../store/gameStore';

/**
 * Mobile / Touch Controls using native Multi-Touch (Touch.identifier) + Mouse fallback:
 * - Left: Virtual Analog Stick (continuous -1..+1 steering, guaranteed instant release)
 * - Right: PS2-style Diamond Action Pads (× Acelerar, □ Freio/Ré, ○ Drift, △ Pause)
 */
export function MobileControls() {
  const visible = useIsMobileDevice();
  const isPaused = useGameStore((s) => s.isPaused);
  const togglePause = useGameStore((s) => s.togglePause);
  const isNitroActive = useGameStore((s) => s.telemetry.isNitroActive);

  const stickBaseRef = useRef<HTMLDivElement>(null);
  const activeTouchIdRef = useRef<number | null>(null);
  const mouseDraggingRef = useRef(false);
  const lastTouchTimeRef = useRef<number>(0);
  const lastAccelTapRef = useRef<number>(0);
  const [knobPos, setKnobPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [stickActive, setStickActive] = useState(false);

  const [pressed, setPressed] = useState({
    accel: false,
    brake: false,
    drift: false,
  });

  const maxRadius = 42;

  const releaseStick = useCallback(() => {
    activeTouchIdRef.current = null;
    mouseDraggingRef.current = false;
    setStickActive(false);
    setKnobPos({ x: 0, y: 0 });
    touchControlState.steerAxis = 0;
    touchControlState.left = false;
    touchControlState.right = false;
  }, []);

  const updateStickFromClient = useCallback((clientX: number, clientY: number) => {
    const el = stickBaseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxRadius) {
      dx = (dx / dist) * maxRadius;
      dy = (dy / dist) * maxRadius;
    }
    setKnobPos({ x: dx, y: dy });
    // Negative dx (left) => positive steerAxis (+1 = left), with 12% deadzone
    const normX = -(dx / maxRadius);
    const deadzone = 0.12;
    if (Math.abs(normX) < deadzone) {
      touchControlState.steerAxis = 0;
    } else {
      const scaled = (Math.abs(normX) - deadzone) / (1 - deadzone);
      // Slight cubic curve for ultra-precise micro-steering near center
      touchControlState.steerAxis = Math.sign(normX) * (scaled * 0.65 + scaled * scaled * 0.35);
    }
  }, []);

  // Reset all touch inputs when paused
  useEffect(() => {
    if (isPaused) {
      resetTouchControls();
      releaseStick();
      setPressed({ accel: false, brake: false, drift: false });
    }
  }, [isPaused, releaseStick]);

  // Global mouse & touch-end safety net so steering NEVER sticks
  useEffect(() => {
    const onMouseMove = (e: MouseEvent) => {
      if (!mouseDraggingRef.current) return;
      updateStickFromClient(e.clientX, e.clientY);
    };
    const onMouseUp = () => {
      if (mouseDraggingRef.current) releaseStick();
    };
    const onGlobalTouchEnd = (e: TouchEvent) => {
      if (activeTouchIdRef.current === null) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === activeTouchIdRef.current) {
          releaseStick();
          return;
        }
      }
      if (e.touches.length === 0) releaseStick();
    };
    const onVisibility = () => {
      if (document.hidden) {
        resetTouchControls();
        releaseStick();
        setPressed({ accel: false, brake: false, drift: false });
      }
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('touchend', onGlobalTouchEnd, { passive: true });
    window.addEventListener('touchcancel', onGlobalTouchEnd, { passive: true });
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('touchend', onGlobalTouchEnd);
      window.removeEventListener('touchcancel', onGlobalTouchEnd);
      document.removeEventListener('visibilitychange', onVisibility);
      resetTouchControls();
    };
  }, [releaseStick, updateStickFromClient]);

  if (!visible) return null;

  const onStickTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    const touch = e.changedTouches[0];
    if (!touch) return;
    activeTouchIdRef.current = touch.identifier;
    setStickActive(true);
    updateStickFromClient(touch.clientX, touch.clientY);
  };

  const onStickTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (activeTouchIdRef.current === null) return;
    for (let i = 0; i < e.touches.length; i++) {
      const t = e.touches[i];
      if (t.identifier === activeTouchIdRef.current) {
        updateStickFromClient(t.clientX, t.clientY);
        return;
      }
    }
  };

  const onStickMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    mouseDraggingRef.current = true;
    setStickActive(true);
    updateStickFromClient(e.clientX, e.clientY);
  };

  const bindPad = (
    key: 'accel' | 'brake' | 'drift',
    controlField: 'forward' | 'backward' | 'drift'
  ) => {
    const press = () => {
      touchControlState[controlField] = true;
      if (key === 'accel') {
        const now = performance.now();
        if (now - lastAccelTapRef.current < 360) {
          // Double-tap on × (Gás) ignites Nitro while held!
          touchControlState.nitro = true;
        }
        lastAccelTapRef.current = now;
      }
      setPressed((p) => ({ ...p, [key]: true }));
    };
    const release = () => {
      touchControlState[controlField] = false;
      if (key === 'accel') {
        touchControlState.nitro = false;
      }
      setPressed((p) => ({ ...p, [key]: false }));
    };
    return {
      onTouchStart: () => {
        lastTouchTimeRef.current = performance.now();
        press();
      },
      onTouchEnd: () => {
        lastTouchTimeRef.current = performance.now();
        release();
      },
      onTouchCancel: release,
      onMouseDown: (e: React.MouseEvent<HTMLButtonElement>) => {
        if (performance.now() - lastTouchTimeRef.current < 500) return;
        e.preventDefault();
        press();
      },
      onMouseUp: () => {
        if (performance.now() - lastTouchTimeRef.current < 500) return;
        release();
      },
      onMouseLeave: () => {
        if (performance.now() - lastTouchTimeRef.current < 500) return;
        release();
      },
    };
  };

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-12 short:bottom-10 pb-[env(safe-area-inset-bottom)] z-30 flex items-end justify-between pl-[max(2.5rem,calc(env(safe-area-inset-left)+1.5rem))] pr-[max(2.5rem,calc(env(safe-area-inset-right)+1.5rem))] sm:pl-[max(3.25rem,calc(env(safe-area-inset-left)+2rem))] sm:pr-[max(3.25rem,calc(env(safe-area-inset-right)+2rem))] select-none">
      {/* LEFT: Virtual Analog Stick (Native Multi-Touch + Mouse) */}
      <div
        ref={stickBaseRef}
        onTouchStart={onStickTouchStart}
        onTouchMove={onStickTouchMove}
        onTouchEnd={releaseStick}
        onTouchCancel={releaseStick}
        onMouseDown={onStickMouseDown}
        className={`pointer-events-auto relative w-28 h-28 short:w-24 short:h-24 rounded-full touch-none flex items-center justify-center border-2 transition ${
          stickActive
            ? 'bg-veloster-navy/80 border-veloster-amber/80 shadow-glow'
            : 'bg-veloster-navy/60 border-white/15 backdrop-blur-md'
        }`}
      >
        <div className="absolute inset-4 rounded-full border border-white/10 pointer-events-none" />
        <span className="absolute left-2 text-[10px] font-bold text-slate-500 pointer-events-none">◀</span>
        <span className="absolute right-2 text-[10px] font-bold text-slate-500 pointer-events-none">▶</span>

        <div
          className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-gradient-to-br from-slate-700 to-slate-950 border-2 border-veloster-amber shadow-lg flex items-center justify-center pointer-events-none"
          style={{
            transform: `translate(${knobPos.x}px, ${knobPos.y}px)`,
          }}
        >
          <div className="w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-veloster-amber/25 border border-veloster-amber/70" />
        </div>
      </div>

      {/* RIGHT: PS2-Style Diamond Action Pads (Icons only, bold neon glow) */}
      <div className="pointer-events-auto relative w-48 h-48 short:w-44 short:h-44 touch-none">
        {/* TOP: △ PAUSE / RESUME */}
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            resetTouchControls();
            releaseStick();
            togglePause();
          }}
          aria-label={isPaused ? 'Retomar corrida' : 'Pausar corrida'}
          className={`absolute top-0 left-1/2 -translate-x-1/2 rounded-full border-2 ring-1 ring-inset ring-white/15 flex items-center justify-center transition active:scale-95 ${
            isPaused
              ? 'bg-emerald-500/45 border-emerald-300 shadow-[0_0_24px_rgba(52,211,153,0.85)]'
              : 'bg-veloster-navy/85 border-emerald-400/80 shadow-[0_0_16px_rgba(52,211,153,0.4)] backdrop-blur-md'
          }`}
          style={{ width: 52, height: 52 }}
        >
          <svg
            viewBox="0 0 24 24"
            className="w-6 h-6 text-emerald-300 drop-shadow-[0_0_8px_rgba(52,211,153,0.95)]"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M12 4.5 20 18.5H4L12 4.5Z" />
          </svg>
        </button>

        {/* LEFT: □ FREIO / RÉ */}
        <button
          type="button"
          {...bindPad('brake', 'backward')}
          aria-label="Freio e Ré"
          className={`absolute left-0 top-1/2 -translate-y-1/2 rounded-full border-2 ring-1 ring-inset ring-white/15 flex items-center justify-center transition active:scale-95 ${
            pressed.brake
              ? 'bg-rose-500/50 border-rose-300 shadow-[0_0_24px_rgba(251,113,133,0.85)]'
              : 'bg-veloster-navy/85 border-rose-400/80 shadow-[0_0_16px_rgba(251,113,133,0.4)] backdrop-blur-md'
          }`}
          style={{ width: 52, height: 52 }}
        >
          <svg
            viewBox="0 0 24 24"
            className="w-6 h-6 text-rose-300 drop-shadow-[0_0_8px_rgba(251,113,133,0.95)]"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <rect x="5" y="5" width="14" height="14" rx="2.2" />
          </svg>
        </button>

        {/* RIGHT: ○ DRIFT */}
        <button
          type="button"
          {...bindPad('drift', 'drift')}
          aria-label="Drift"
          className={`absolute right-0 top-1/2 -translate-y-1/2 rounded-full border-2 ring-1 ring-inset ring-white/15 flex items-center justify-center transition active:scale-95 ${
            pressed.drift
              ? 'bg-veloster-amber/50 border-veloster-gold shadow-[0_0_26px_rgba(255,122,24,0.9)]'
              : 'bg-veloster-navy/85 border-veloster-amber/85 shadow-[0_0_16px_rgba(255,122,24,0.45)] backdrop-blur-md'
          }`}
          style={{ width: 52, height: 52 }}
        >
          <svg
            viewBox="0 0 24 24"
            className="w-6 h-6 text-veloster-amber drop-shadow-[0_0_8px_rgba(255,122,24,0.95)]"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.8"
          >
            <circle cx="12" cy="12" r="7.5" />
          </svg>
        </button>

        {/* BOTTOM: × ACELERAR (2× Toque = NITRO!) */}
        <button
          type="button"
          {...bindPad('accel', 'forward')}
          aria-label="Acelerar (toque duplo para Nitro)"
          className={`absolute bottom-0 left-1/2 -translate-x-1/2 rounded-full border-2 ring-1 ring-inset ring-white/20 flex items-center justify-center transition active:scale-95 ${
            pressed.accel && isNitroActive
              ? 'bg-gradient-to-br from-veloster-orange/75 to-veloster-gold/75 border-veloster-gold shadow-[0_0_32px_rgba(234,179,8,0.95)] animate-pulse'
              : pressed.accel
                ? 'bg-sky-500/50 border-sky-200 shadow-[0_0_28px_rgba(56,189,248,0.9)]'
                : 'bg-veloster-navy/90 border-sky-400/85 shadow-[0_0_18px_rgba(56,189,248,0.5)] backdrop-blur-md'
          }`}
          style={{ width: 60, height: 60 }}
        >
          <svg
            viewBox="0 0 24 24"
            className={`w-7 h-7 ${
              pressed.accel && isNitroActive
                ? 'text-veloster-gold drop-shadow-[0_0_10px_rgba(250,204,21,1)]'
                : 'text-sky-300 drop-shadow-[0_0_10px_rgba(56,189,248,0.95)]'
            }`}
            fill="none"
            stroke="currentColor"
            strokeWidth="3.1"
            strokeLinecap="round"
          >
            <path d="M6 6 18 18M18 6 6 18" />
          </svg>
        </button>
      </div>
    </div>
  );
}
