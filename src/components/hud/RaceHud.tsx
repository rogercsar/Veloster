import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowUp,
  Camera,
  CornerUpLeft,
  CornerUpRight,
  Flag,
  Mic,
  MicOff,
  Navigation,
  Pause,
  RotateCcw,
  Timer,
  Home,
} from 'lucide-react';
import { useGameStore } from '../../store/gameStore';
import { p2pManager, type P2PUiState } from '../../lib/p2pMultiplayer';
import { Speedometer } from './Speedometer';
import { Minimap } from './Minimap';
import { MobileControls, useIsMobileDevice } from './MobileControls';
import { RadioWidget } from './RadioWidget';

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
  const [p2p, setP2P] = useState<P2PUiState>(() => p2pManager.getState());

  useEffect(() => {
    return p2pManager.subscribe(setP2P);
  }, []);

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

        {/* Top-Center: Off-Route Alert OR Anticipatory Upcoming Turn Callout */}
        <div className="flex flex-col items-center">
          {telemetry.offRoute ? (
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
          ) : (
            telemetry.upcomingTurn && (
              <div
                className={`glass-panel rounded-xl px-3 py-1.5 sm:px-4 sm:py-2 flex items-center gap-2.5 border transition ${
                  telemetry.upcomingTurn === 'finish'
                    ? 'border-veloster-gold/70 shadow-gold'
                    : telemetry.distanceToNext < 65
                      ? 'border-veloster-amber shadow-glow animate-pulse'
                      : 'border-veloster-amber/50'
                }`}
              >
                <div
                  className={`w-7 h-7 sm:w-9 sm:h-9 rounded-lg flex items-center justify-center shrink-0 ${
                    telemetry.upcomingTurn === 'finish'
                      ? 'bg-veloster-gold/20 text-veloster-gold'
                      : 'bg-veloster-amber/20 text-veloster-amber'
                  }`}
                >
                  {telemetry.upcomingTurn === 'left' && (
                    <CornerUpLeft className="w-5 h-5 sm:w-6 sm:h-6 stroke-[2.75]" />
                  )}
                  {telemetry.upcomingTurn === 'right' && (
                    <CornerUpRight className="w-5 h-5 sm:w-6 sm:h-6 stroke-[2.75]" />
                  )}
                  {telemetry.upcomingTurn === 'straight' && (
                    <ArrowUp className="w-5 h-5 sm:w-6 sm:h-6 stroke-[2.75]" />
                  )}
                  {telemetry.upcomingTurn === 'finish' && (
                    <Flag className="w-4 h-4 sm:w-5 sm:h-5" />
                  )}
                </div>

                <div className="leading-tight">
                  <div className="font-display text-[10px] sm:text-xs font-black uppercase tracking-wider text-white">
                    {telemetry.upcomingTurn === 'left'
                      ? 'Vire à Esquerda'
                      : telemetry.upcomingTurn === 'right'
                        ? 'Vire à Direita'
                        : telemetry.upcomingTurn === 'finish'
                          ? 'Chegada à Frente'
                          : 'Siga em Frente'}
                  </div>
                  <div className="font-mono text-[10px] sm:text-xs font-bold text-veloster-gold tabular-nums">
                    em {telemetry.distanceToNext} m
                  </div>
                </div>
              </div>
            )
          )}
        </div>

        {/* Top-Right: Quick Actions + Mic Mute (P2P) + Online Radio (+ Compact Speedometer on Mobile) */}
        <div className="flex flex-col items-end gap-1.5">
          <div className="pointer-events-auto flex items-center gap-1.5">
            {gameMode === 'p2p' && p2p.micEnabled && (
              <button
                onClick={() => p2pManager.toggleMuteMic()}
                title={p2p.micMuted ? 'Ativar Microfone' : 'Silenciar Microfone'}
                className={`glass-panel rounded-lg p-1.5 transition border ${
                  p2p.micMuted
                    ? 'border-rose-400/50 text-rose-400'
                    : 'border-emerald-400/50 text-emerald-400'
                }`}
              >
                {p2p.micMuted ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
              </button>
            )}
            <div className="hidden sm:block">
              <RadioWidget compact />
            </div>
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
