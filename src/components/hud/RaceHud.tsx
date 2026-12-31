import { AlertTriangle, Camera, Flag, Navigation, Pause, RotateCcw, Timer, Home } from 'lucide-react';
import { useGameStore } from '../../store/gameStore';
import { Speedometer } from './Speedometer';
import { Minimap } from './Minimap';
import { MobileControls, useIsMobileDevice } from './MobileControls';

export function formatRaceTime(ms: number): string {
  const totalSec = Math.max(0, ms / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = Math.floor(totalSec % 60);
  const hundredths = Math.floor((ms % 1000) / 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(
    hundredths
  ).padStart(2, '0')}`;
}

export function RaceHud() {
  const telemetry = useGameStore((s) => s.telemetry);
  const gameMode = useGameStore((s) => s.gameMode);
  const cameraMode = useGameStore((s) => s.cameraMode);
  const cycleCameraMode = useGameStore((s) => s.cycleCameraMode);
  const restartRace = useGameStore((s) => s.restartRace);
  const togglePause = useGameStore((s) => s.togglePause);
  const setScreen = useGameStore((s) => s.setScreen);
  const isMobile = useIsMobileDevice();

  const arrowDeg = (telemetry.offRouteArrowAngle * 180) / Math.PI;

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-2.5 sm:p-4">
      {/* Top Bar: Corner-tucked Telemetry (Left & Right) so the center road stays 100% clear */}
      <div className="flex items-start justify-between gap-2">
        {/* Top-Left: Timer + Distance (+ Compact Minimap on Mobile) */}
        <div className="flex flex-col items-start gap-1.5">
          <div className="flex items-center gap-1.5">
            <div className="glass-panel rounded-lg px-2.5 py-1 flex items-center gap-1.5">
              <Timer className="w-3.5 h-3.5 text-veloster-amber" />
              <span className="font-mono text-xs sm:text-base font-bold text-white tabular-nums">
                {formatRaceTime(telemetry.elapsedMs)}
              </span>
            </div>

            <div className="glass-panel rounded-lg px-2.5 py-1 flex items-center gap-1.5">
              <Flag className="w-3.5 h-3.5 text-veloster-gold" />
              <span className="font-mono text-xs sm:text-base font-bold text-veloster-gold tabular-nums">
                {telemetry.distanceToFinish >= 1000
                  ? `${(telemetry.distanceToFinish / 1000).toFixed(2)}km`
                  : `${telemetry.distanceToFinish}m`}
              </span>
            </div>

            {gameMode === 'practice' ? (
              <div className="glass-panel rounded-lg px-2 py-1 text-[10px] sm:text-xs font-display font-bold uppercase text-sky-400">
                Treino
              </div>
            ) : (
              <div className="glass-panel rounded-lg px-2.5 py-1 font-display text-xs sm:text-sm font-black text-veloster-amber tabular-nums">
                {telemetry.racePosition}º
                <span className="text-slate-400 text-[10px] font-semibold">
                  /{telemetry.totalRacers}
                </span>
              </div>
            )}
          </div>

          {isMobile && <Minimap compact />}
        </div>

        {/* Top-Center: Discrete Off-Route Alert */}
        <div className="flex flex-col items-center">
          {telemetry.offRoute && (
            <div className="glass-panel border-veloster-amber/50 rounded-lg px-3 py-1.5 flex items-center gap-2 shadow-glow animate-pulse">
              <AlertTriangle className="w-3.5 h-3.5 text-veloster-amber shrink-0" />
              <span className="text-[10px] sm:text-xs font-bold uppercase tracking-wider text-veloster-amber">
                Volte para a rota
              </span>
              <div
                className="w-5 h-5 rounded-full bg-veloster-amber/20 border border-veloster-amber flex items-center justify-center"
                style={{ transform: `rotate(${arrowDeg}deg)` }}
              >
                <Navigation className="w-3 h-3 text-veloster-amber fill-veloster-amber" />
              </div>
            </div>
          )}
        </div>

        {/* Top-Right: Quick Actions (+ Compact Speedometer on Mobile) */}
        <div className="flex flex-col items-end gap-1.5">
          <div className="pointer-events-auto flex items-center gap-1.5">
            <button
              onClick={cycleCameraMode}
              title="Alternar Câmera (C)"
              className="glass-panel hover:border-veloster-amber/50 rounded-lg px-2.5 py-1.5 text-[10px] sm:text-xs font-semibold text-slate-200 flex items-center gap-1 transition"
            >
              <Camera className="w-3.5 h-3.5 text-veloster-amber" />
              <span className="uppercase hidden sm:inline">{cameraMode}</span>
            </button>
            {!isMobile && (
              <button
                onClick={togglePause}
                title="Pausar (ESC / P)"
                className="glass-panel hover:border-veloster-amber/50 rounded-lg p-1.5 text-slate-200 transition"
              >
                <Pause className="w-3.5 h-3.5 text-veloster-amber" />
              </button>
            )}
            <button
              onClick={restartRace}
              title="Reiniciar Corrida"
              className="glass-panel hover:border-veloster-amber/50 rounded-lg p-1.5 text-slate-200 transition"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setScreen('menu')}
              title="Menu Principal"
              className="glass-panel hover:border-veloster-amber/50 rounded-lg p-1.5 text-slate-200 transition"
            >
              <Home className="w-3.5 h-3.5" />
            </button>
          </div>

          {isMobile && <Speedometer compact />}
        </div>
      </div>

      {/* Desktop Bottom Corners (hidden on mobile where pads occupy bottom corners) */}
      {!isMobile && (
        <div className="flex items-end justify-between gap-4">
          <Minimap />

          <div className="hidden lg:flex items-center gap-4 glass-panel rounded-full px-5 py-1.5 text-[11px] text-slate-300 tracking-wide">
            <span>
              <strong className="text-white">WASD / Setas</strong> Dirigir
            </span>
            <span>
              <strong className="text-veloster-amber">Espaço</strong> Drift
            </span>
            <span>
              <strong className="text-veloster-gold">Shift</strong> Nitro
            </span>
            <span>
              <strong className="text-white">C</strong> Câmera
            </span>
            <span>
              <strong className="text-white">R</strong> Reposicionar
            </span>
          </div>

          <Speedometer />
        </div>
      )}

      {/* Mobile / Touch Virtual Analog (Bottom-Left) + PS2 Pads (Bottom-Right) */}
      <MobileControls />
    </div>
  );
}
