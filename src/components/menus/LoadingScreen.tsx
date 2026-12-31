import { useEffect, useState } from 'react';
import { useProgress } from '@react-three/drei';
import { playStartupIntroSound } from '../../game/soundEffects';

interface LoadingScreenProps {
  onComplete: () => void;
}

const LOADING_TIPS = [
  'Use o Drift nas curvas para recarregar o Nitro mais rápido.',
  'Sem bloqueios físicos: siga as setas holográficas ou corte pela cidade aberta.',
  'No mobile, use o analógico esquerdo para direção precisa e △ para pausar.',
  'Alterne entre as câmeras Chase, Far e Hood a qualquer momento.',
];

function getStatusMessage(percent: number): string {
  if (percent < 30) return 'Inicializando motor 3D...';
  if (percent < 65) return 'Carregando veículos tunados...';
  if (percent < 92) return 'Construindo cidade aberta e física...';
  return 'Pronto para a largada!';
}

export function LoadingScreen({ onComplete }: LoadingScreenProps) {
  const { progress, active } = useProgress();
  const [displayProgress, setDisplayProgress] = useState(0);
  const [fadingOut, setFadingOut] = useState(false);
  const [tipIndex] = useState(() => Math.floor(Math.random() * LOADING_TIPS.length));

  useEffect(() => {
    playStartupIntroSound();
    const startTime = performance.now();
    const minDurationMs = 2800;
    let rafId = 0;
    let finished = false;

    const tick = () => {
      const elapsed = performance.now() - startTime;
      const timeProgress = Math.min(100, (elapsed / minDurationMs) * 100);
      // Combine real Three.js asset progress with smooth minimum ramp
      const assetProgress = active ? progress : 100;
      const target = Math.min(timeProgress, assetProgress);

      setDisplayProgress((prev) => {
        const next = prev + (target - prev) * 0.16;
        return target >= 99.5 && next > 98.5 ? 100 : next;
      });

      if (elapsed >= minDurationMs && (!active || progress >= 100) && !finished) {
        finished = true;
        setDisplayProgress(100);
        setFadingOut(true);
        window.setTimeout(onComplete, 480);
        return;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [active, progress, onComplete]);

  const rounded = Math.round(displayProgress);

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col items-center justify-between px-6 py-6 sm:py-10 bg-[#050a16] transition-opacity duration-500 ${
        fadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Subtle Ambient Racing Glow */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -top-24 left-1/2 -translate-x-1/2 w-[540px] h-[260px] rounded-full bg-veloster-amber/15 blur-[110px]" />
        <div className="absolute -bottom-24 left-1/2 -translate-x-1/2 w-[480px] h-[220px] rounded-full bg-sky-500/10 blur-[100px]" />
      </div>

      {/* Top Subtle Tag */}
      <div className="relative z-10 text-[10px] sm:text-xs font-bold uppercase tracking-[0.3em] text-slate-400">
        Open City Street Racing
      </div>

      {/* Center Logo + Progress Bar */}
      <div className="relative z-10 flex flex-col items-center w-full max-w-md gap-4 sm:gap-6">
        <img
          src="./images/veloster-logo.png"
          alt="Veloster Urban Racing"
          className="w-60 sm:w-80 md:w-96 short:w-52 h-auto object-contain drop-shadow-[0_8px_32px_rgba(255,122,24,0.4)] animate-pulse"
          draggable={false}
        />

        <div className="w-full space-y-2">
          <div className="flex items-center justify-between text-[11px] sm:text-xs">
            <span className="font-semibold text-slate-300 tracking-wide">
              {getStatusMessage(rounded)}
            </span>
            <span className="font-mono font-bold text-veloster-gold tabular-nums">
              {rounded}%
            </span>
          </div>

          {/* Skewed Racing Progress Bar */}
          <div className="racing-skew h-2.5 sm:h-3 w-full rounded-md bg-slate-900/90 border border-white/10 overflow-hidden p-0.5">
            <div
              className="h-full rounded-sm bg-gradient-to-r from-veloster-orange via-veloster-amber to-veloster-gold shadow-glow transition-[width] duration-75"
              style={{ width: `${rounded}%` }}
            />
          </div>
        </div>
      </div>

      {/* Bottom Pro-Tip */}
      <div className="relative z-10 text-center max-w-lg">
        <p className="text-[11px] sm:text-xs text-slate-400">
          <span className="text-veloster-amber font-bold uppercase tracking-wider mr-1.5">
            Dica:
          </span>
          {LOADING_TIPS[tipIndex]}
        </p>
      </div>
    </div>
  );
}
