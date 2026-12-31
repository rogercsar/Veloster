import { Camera, Car, Home, Pause, Play, RotateCcw } from 'lucide-react';
import { getCityById, getVehicleById } from '../../game/assetsRegistry';
import { useGameStore } from '../../store/gameStore';
import { formatRaceTime } from '../../lib/formatters';
import { RadioWidget } from '../hud/RadioWidget';

export function PauseModal() {
  const isPaused = useGameStore((s) => s.isPaused);
  const togglePause = useGameStore((s) => s.togglePause);
  const restartRace = useGameStore((s) => s.restartRace);
  const setScreen = useGameStore((s) => s.setScreen);
  const cameraMode = useGameStore((s) => s.cameraMode);
  const cycleCameraMode = useGameStore((s) => s.cycleCameraMode);
  const selectedCityId = useGameStore((s) => s.selectedCityId);
  const selectedVehicleId = useGameStore((s) => s.selectedVehicleId);
  const telemetry = useGameStore((s) => s.telemetry);

  if (!isPaused) return null;

  const city = getCityById(selectedCityId);
  const vehicle = getVehicleById(selectedVehicleId);

  return (
    <div className="fixed inset-0 z-[25] flex items-center justify-center p-4 bg-veloster-navy/75 backdrop-blur-md">
      <div className="glass-panel rounded-2xl sm:rounded-3xl p-4 sm:p-6 w-full max-w-sm border-veloster-amber/30 shadow-2xl space-y-4 short:space-y-2.5">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-3 short:pb-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-veloster-amber/15 border border-veloster-amber/40 flex items-center justify-center">
              <Pause className="w-4 h-4 text-veloster-amber" />
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-[0.22em] text-veloster-amber">
                Jogo Pausado
              </div>
              <h2 className="font-display text-lg sm:text-xl font-black text-white leading-tight">
                {city.name}
              </h2>
            </div>
          </div>

          <img
            src="./images/veloster-logo.png"
            alt="Veloster"
            className="h-8 w-auto object-contain opacity-90"
            draggable={false}
          />
        </div>

        {/* Live Telemetry Snapshot */}
        <div className="grid grid-cols-3 gap-2 rounded-xl bg-veloster-navy/85 border border-white/10 p-2.5 text-center">
          <div>
            <div className="text-[9px] uppercase tracking-wider text-slate-400">Tempo</div>
            <div className="font-mono text-xs sm:text-sm font-bold text-white tabular-nums">
              {formatRaceTime(telemetry.elapsedMs)}
            </div>
          </div>
          <div className="border-x border-white/10">
            <div className="text-[9px] uppercase tracking-wider text-slate-400">Checkpoints</div>
            <div className="font-mono text-xs sm:text-sm font-bold text-veloster-amber">
              {telemetry.currentCheckpoint}/{telemetry.totalCheckpoints}
            </div>
          </div>
          <div>
            <div className="text-[9px] uppercase tracking-wider text-slate-400">Veículo</div>
            <div className="text-[10px] sm:text-xs font-bold text-veloster-gold truncate px-1">
              {vehicle.name}
            </div>
          </div>
        </div>

        {/* Online Radio Quick Control */}
        <div className="flex justify-center">
          <RadioWidget compact />
        </div>

        {/* Action Buttons */}
        <div className="space-y-2 short:space-y-1.5">
          <button
            onClick={togglePause}
            className="w-full rounded-xl bg-gradient-to-r from-veloster-orange via-veloster-amber to-veloster-gold py-3 short:py-2 px-4 font-display text-xs sm:text-sm font-black uppercase tracking-wider text-veloster-navy flex items-center justify-center gap-2 shadow-glow hover:brightness-110 active:scale-[0.98] transition"
          >
            <Play className="w-4 h-4 fill-veloster-navy" />
            Continuar Corrida
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={restartRace}
              className="glass-panel hover:border-veloster-amber/50 rounded-xl py-2.5 short:py-2 px-3 text-xs font-bold uppercase tracking-wider text-white flex items-center justify-center gap-1.5 transition"
            >
              <RotateCcw className="w-3.5 h-3.5 text-veloster-amber" />
              Reiniciar
            </button>

            <button
              onClick={cycleCameraMode}
              className="glass-panel hover:border-veloster-gold/50 rounded-xl py-2.5 short:py-2 px-3 text-xs font-bold uppercase tracking-wider text-white flex items-center justify-center gap-1.5 transition"
            >
              <Camera className="w-3.5 h-3.5 text-veloster-gold" />
              Cam: {cameraMode}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => setScreen('garage')}
              className="glass-panel hover:border-white/30 rounded-xl py-2.5 short:py-2 px-3 text-xs font-bold uppercase tracking-wider text-slate-200 flex items-center justify-center gap-1.5 transition"
            >
              <Car className="w-3.5 h-3.5 text-slate-300" />
              Garagem
            </button>

            <button
              onClick={() => setScreen('menu')}
              className="glass-panel hover:border-white/30 rounded-xl py-2.5 short:py-2 px-3 text-xs font-bold uppercase tracking-wider text-slate-200 flex items-center justify-center gap-1.5 transition"
            >
              <Home className="w-3.5 h-3.5 text-slate-300" />
              Menu
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
