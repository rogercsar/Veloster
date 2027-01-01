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
    <div className="fixed inset-0 z-[25] flex items-center justify-center p-3 bg-veloster-navy/70 backdrop-blur-md">
      <div className="glass-panel rounded-2xl p-3.5 sm:p-4 w-full max-w-[300px] sm:max-w-xs max-h-[92vh] overflow-y-auto border-veloster-amber/30 shadow-2xl space-y-2.5">
        {/* Compact Header */}
        <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-veloster-amber/15 border border-veloster-amber/40 flex items-center justify-center shrink-0">
              <Pause className="w-3.5 h-3.5 text-veloster-amber" />
            </div>
            <div className="min-w-0">
              <div className="text-[9px] font-bold uppercase tracking-[0.2em] text-veloster-amber leading-none">
                Pausado
              </div>
              <h2 className="font-display text-sm font-black text-white truncate">{city.name}</h2>
            </div>
          </div>

          <img
            src="./images/veloster-logo.png"
            alt="Veloster"
            className="h-6 w-auto object-contain opacity-90 shrink-0"
            draggable={false}
          />
        </div>

        {/* Compact Telemetry Snapshot */}
        <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-veloster-navy/85 border border-white/10 p-2 text-center">
          <div>
            <div className="text-[8px] uppercase text-slate-400">Tempo</div>
            <div className="font-mono text-[11px] font-bold text-white tabular-nums">
              {formatRaceTime(telemetry.elapsedMs)}
            </div>
          </div>
          <div className="border-x border-white/10">
            <div className="text-[8px] uppercase text-slate-400">CP</div>
            <div className="font-mono text-[11px] font-bold text-veloster-amber">
              {telemetry.currentCheckpoint}/{telemetry.totalCheckpoints}
            </div>
          </div>
          <div>
            <div className="text-[8px] uppercase text-slate-400">Carro</div>
            <div className="text-[10px] font-bold text-veloster-gold truncate px-0.5">
              {vehicle.name}
            </div>
          </div>
        </div>

        {/* Compact Online Radio */}
        <div className="flex justify-center">
          <RadioWidget compact />
        </div>

        {/* Compact Actions */}
        <div className="space-y-1.5">
          <button
            onClick={togglePause}
            className="w-full rounded-xl bg-gradient-to-r from-veloster-orange via-veloster-amber to-veloster-gold py-2 px-3 font-display text-xs font-black uppercase tracking-wider text-veloster-navy flex items-center justify-center gap-1.5 shadow-glow hover:brightness-110 active:scale-[0.98] transition"
          >
            <Play className="w-3.5 h-3.5 fill-veloster-navy" />
            Continuar
          </button>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              onClick={restartRace}
              className="glass-panel hover:border-veloster-amber/50 rounded-xl py-1.5 px-2.5 text-[10px] font-bold uppercase tracking-wider text-white flex items-center justify-center gap-1 transition"
            >
              <RotateCcw className="w-3 h-3 text-veloster-amber" />
              Reiniciar
            </button>

            <button
              onClick={cycleCameraMode}
              className="glass-panel hover:border-veloster-gold/50 rounded-xl py-1.5 px-2.5 text-[10px] font-bold uppercase tracking-wider text-white flex items-center justify-center gap-1 transition"
            >
              <Camera className="w-3 h-3 text-veloster-gold" />
              {cameraMode}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              onClick={() => setScreen('garage')}
              className="glass-panel hover:border-white/30 rounded-xl py-1.5 px-2.5 text-[10px] font-bold uppercase tracking-wider text-slate-200 flex items-center justify-center gap-1 transition"
            >
              <Car className="w-3 h-3 text-slate-300" />
              Garagem
            </button>

            <button
              onClick={() => setScreen('menu')}
              className="glass-panel hover:border-white/30 rounded-xl py-1.5 px-2.5 text-[10px] font-bold uppercase tracking-wider text-slate-200 flex items-center justify-center gap-1 transition"
            >
              <Home className="w-3 h-3 text-slate-300" />
              Menu
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
