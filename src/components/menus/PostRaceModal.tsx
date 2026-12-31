import { Car, Flag, RotateCcw, Trophy } from 'lucide-react';
import { getCityById, getVehicleById } from '../../game/assetsRegistry';
import { useGameStore } from '../../store/gameStore';
import { formatRaceTime } from '../hud/RaceHud';

export function PostRaceModal() {
  const lastFinishTimeMs = useGameStore((s) => s.lastFinishTimeMs);
  const selectedCityId = useGameStore((s) => s.selectedCityId);
  const selectedVehicleId = useGameStore((s) => s.selectedVehicleId);
  const restartRace = useGameStore((s) => s.restartRace);
  const setScreen = useGameStore((s) => s.setScreen);

  const city = getCityById(selectedCityId);
  const vehicle = getVehicleById(selectedVehicleId);

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-6 bg-veloster-navy/75 backdrop-blur-md">
      <div className="glass-panel rounded-3xl p-8 w-full max-w-md text-center border-veloster-gold/30 shadow-2xl space-y-6">
        <div className="flex flex-col items-center">
          <img
            src="./images/veloster-logo.png"
            alt="Veloster"
            className="w-44 h-auto object-contain -my-3 drop-shadow-[0_4px_16px_rgba(255,122,24,0.35)]"
            draggable={false}
          />
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-veloster-gold/15 border border-veloster-gold/40 mx-auto shadow-gold mt-2">
            <Flag className="w-6 h-6 text-veloster-gold" />
          </div>
        </div>

        <div>
          <div className="text-xs font-bold uppercase tracking-[0.25em] text-veloster-amber">
            Corrida Concluída
          </div>
          <h2 className="font-display text-3xl font-black text-white mt-1">{city.name}</h2>
          <p className="text-xs text-slate-400 mt-1">{vehicle.name}</p>
        </div>

        <div className="rounded-2xl bg-veloster-navy/90 border border-white/10 py-5 px-4">
          <div className="text-[11px] uppercase tracking-[0.2em] text-slate-400">Tempo Final</div>
          <div className="font-mono text-4xl font-black text-veloster-gold mt-1 tabular-nums">
            {formatRaceTime(lastFinishTimeMs ?? 0)}
          </div>
          <div className="text-[11px] text-emerald-400 mt-2">
            Tempo registrado no ranking automaticamente
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          <button
            onClick={restartRace}
            className="w-full rounded-xl bg-gradient-to-r from-veloster-orange to-veloster-amber py-3.5 px-5 font-display text-sm font-black uppercase tracking-wider text-veloster-navy flex items-center justify-center gap-2 shadow-glow hover:brightness-110 transition"
          >
            <RotateCcw className="w-4 h-4" />
            Reiniciar Instantaneamente
          </button>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              onClick={() => setScreen('garage')}
              className="glass-panel hover:border-veloster-amber/50 rounded-xl py-3 px-4 text-xs font-bold uppercase tracking-wider text-white flex items-center justify-center gap-1.5 transition"
            >
              <Car className="w-4 h-4 text-veloster-amber" />
              Garagem
            </button>
            <button
              onClick={() => setScreen('leaderboard')}
              className="glass-panel hover:border-veloster-gold/50 rounded-xl py-3 px-4 text-xs font-bold uppercase tracking-wider text-white flex items-center justify-center gap-1.5 transition"
            >
              <Trophy className="w-4 h-4 text-veloster-gold" />
              Ranking
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
