import { useEffect, useRef, useState } from 'react';
import { resetTouchControls, touchControlState } from '../../game/controls';
import { useGameStore } from '../../store/gameStore';

/**
 * Automatically detects mobile / touch devices (pointer: coarse, touch points, mobile UA, or short landscape).
 */
export function useIsMobileDevice(): boolean {
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const check = () => {
      const coarse = window.matchMedia('(pointer: coarse)').matches;
      const hasTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
      const mobileUa = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
      const shortLandscape = window.innerHeight <= 520 && window.innerWidth <= 1024;
      setIsMobile(coarse || mobileUa || shortLandscape || (hasTouch && window.innerWidth < 1024));
    };
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  return isMobile;
}

/**
 * Mobile / Touch Controls (auto-shown on mobile/touch devices):
 * - Left: Virtual Analog Stick (continuous -1..+1 steering)
 * - Right: PS2-style Diamond Action Pads (× Acelerar, □ Freio/Ré, ○ Nitro/Drift, △ Pause)
 */
export function MobileControls() {
  const visible = useIsMobileDevice();
  const isPaused = useGameStore((s) => s.isPaused);
  const togglePause = useGameStore((s) => s.togglePause);

  const stickBaseRef = useRef<HTMLDivElement>(null);
  const stickPointerIdRef = useRef<number | null>(null);
  const [knobPos, setKnobPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [stickActive, setStickActive] = useState(false);

  const [pressed, setPressed] = useState({
    accel: false,
    brake: false,
    drift: false,
  });

  useEffect(() => {
    return () => resetTouchControls();
  }, []);

  if (!visible) return null;

  const maxRadius = 44;

  const updateStickFromClient = (clientX: number, clientY: number) => {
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
    const normX = -(dx / maxRadius);
    touchControlState.steerAxis = Math.abs(normX) < 0.08 ? 0 : normX;
  };

  const onStickDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (stickPointerIdRef.current !== null) return;
    stickPointerIdRef.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    setStickActive(true);
    updateStickFromClient(e.clientX, e.clientY);
  };

  const onStickMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (stickPointerIdRef.current !== e.pointerId) return;
    updateStickFromClient(e.clientX, e.clientY);
  };

  const onStickUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (stickPointerIdRef.current !== e.pointerId) return;
    stickPointerIdRef.current = null;
    setStickActive(false);
    setKnobPos({ x: 0, y: 0 });
    touchControlState.steerAxis = 0;
  };

  const bindPad = (
    key: 'accel' | 'brake' | 'drift',
    controlField: 'forward' | 'backward' | 'drift'
  ) => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      touchControlState[controlField] = true;
      setPressed((p) => ({ ...p, [key]: true }));
    },
    onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      touchControlState[controlField] = false;
      setPressed((p) => ({ ...p, [key]: false }));
    },
    onPointerCancel: () => {
      touchControlState[controlField] = false;
      setPressed((p) => ({ ...p, [key]: false }));
    },
  });

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-2.5 short:bottom-2 z-30 flex items-end justify-between px-4 sm:px-6 select-none">
      {/* LEFT: Virtual Analog Stick */}
      <div
        ref={stickBaseRef}
        onPointerDown={onStickDown}
        onPointerMove={onStickMove}
        onPointerUp={onStickUp}
        onPointerCancel={onStickUp}
        className={`pointer-events-auto relative w-28 h-28 short:w-24 short:h-24 rounded-full touch-none flex items-center justify-center border-2 transition ${
          stickActive
            ? 'bg-veloster-navy/80 border-veloster-amber/80 shadow-glow'
            : 'bg-veloster-navy/60 border-white/15 backdrop-blur-md'
        }`}
      >
        <div className="absolute inset-4 rounded-full border border-white/10" />
        <span className="absolute left-2 text-[10px] font-bold text-slate-500">◀</span>
        <span className="absolute right-2 text-[10px] font-bold text-slate-500">▶</span>

        <div
          className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-gradient-to-br from-slate-700 to-slate-950 border-2 border-veloster-amber shadow-lg flex items-center justify-center"
          style={{
            transform: `translate(${knobPos.x}px, ${knobPos.y}px)`,
          }}
        >
          <div className="w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-veloster-amber/25 border border-veloster-amber/70" />
        </div>
      </div>

      {/* RIGHT: PS2-Style Diamond Action Pads (△ = Pause/Resume) */}
      <div className="pointer-events-auto relative w-40 h-40 short:w-36 short:h-36 touch-none">
        {/* TOP: △ PAUSE / RESUME */}
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            resetTouchControls();
            togglePause();
          }}
          aria-label={isPaused ? 'Retomar corrida' : 'Pausar corrida'}
          className={`absolute top-0 left-1/2 -translate-x-1/2 rounded-full border-2 flex flex-col items-center justify-center transition active:scale-95 ${
            isPaused
              ? 'bg-emerald-500/40 border-emerald-400 shadow-[0_0_20px_rgba(52,211,153,0.65)]'
              : 'bg-veloster-navy/75 border-emerald-400/60 backdrop-blur-md'
          }`}
          style={{ width: 52, height: 52 }}
        >
          <span className="text-base font-black leading-none text-emerald-400">△</span>
          <span className="text-[8px] font-bold uppercase tracking-wider text-slate-200">
            {isPaused ? 'Play' : 'Pause'}
          </span>
        </button>

        {/* LEFT: □ FREIO / RÉ */}
        <button
          type="button"
          {...bindPad('brake', 'backward')}
          aria-label="Freio e Ré"
          className={`absolute left-0 top-1/2 -translate-y-1/2 rounded-full border-2 flex flex-col items-center justify-center transition active:scale-95 ${
            pressed.brake
              ? 'bg-rose-500/40 border-rose-400 shadow-[0_0_20px_rgba(251,113,133,0.6)]'
              : 'bg-veloster-navy/75 border-rose-400/60 backdrop-blur-md'
          }`}
          style={{ width: 52, height: 52 }}
        >
          <span className="text-base font-black leading-none text-rose-400">□</span>
          <span className="text-[8px] font-bold uppercase tracking-wider text-slate-200">Freio</span>
        </button>

        {/* RIGHT: ○ DRIFT */}
        <button
          type="button"
          {...bindPad('drift', 'drift')}
          aria-label="Drift"
          className={`absolute right-0 top-1/2 -translate-y-1/2 rounded-full border-2 flex flex-col items-center justify-center transition active:scale-95 ${
            pressed.drift
              ? 'bg-veloster-amber/40 border-veloster-amber shadow-glow'
              : 'bg-veloster-navy/75 border-veloster-amber/60 backdrop-blur-md'
          }`}
          style={{ width: 52, height: 52 }}
        >
          <span className="text-base font-black leading-none text-veloster-amber">○</span>
          <span className="text-[8px] font-bold uppercase tracking-wider text-slate-200">Drift</span>
        </button>

        {/* BOTTOM: × ACELERAR */}
        <button
          type="button"
          {...bindPad('accel', 'forward')}
          aria-label="Acelerar"
          className={`absolute bottom-0 left-1/2 -translate-x-1/2 rounded-full border-2 flex flex-col items-center justify-center transition active:scale-95 ${
            pressed.accel
              ? 'bg-sky-500/45 border-sky-300 shadow-[0_0_24px_rgba(56,189,248,0.7)]'
              : 'bg-veloster-navy/80 border-sky-400/70 backdrop-blur-md'
          }`}
          style={{ width: 60, height: 60 }}
        >
          <span className="text-xl font-black leading-none text-sky-400">×</span>
          <span className="text-[8px] font-bold uppercase tracking-wider text-white">Gás</span>
        </button>
      </div>
    </div>
  );
}
