import { ArrowRight, Car, Flag, RotateCcw, Trophy } from 'lucide-react';
import { CITIES_REGISTRY, getCityById, getVehicleById } from '../../game/assetsRegistry';
import { useGameStore } from '../../store/gameStore';
import { formatRaceTime } from '../../lib/formatters';

export function PostRaceModal() {
  const lastFinishTimeMs = useGameStore((s) => s.lastFinishTimeMs);
  const lastRacePosition = useGameStore((s) => s.lastRacePosition);
  const gameMode = useGameStore((s) => s.gameMode);
  const careerCompletedCities = useGameStore((s) => s.careerCompletedCities);
  const selectedCityId = useGameStore((s) => s.selectedCityId);
  const selectedVehicleId = useGameStore((s) => s.selectedVehicleId);
  const startRace = useGameStore((s) => s.startRace);
  const restartRace = useGameStore((s) => s.restartRace);
  const setScreen = useGameStore((s) => s.setScreen);

  const city = getCityById(selectedCityId);
  const vehicle = getVehicleById(selectedVehicleId);
  const won = lastRacePosition === 1;
  const nextCareerCity = CITIES_REGISTRY.find((c) => !careerCompletedCities.includes(c.id));

  const modeTitle =
    gameMode === 'practice'
      ? 'Treino Concluído'
      : won
        ? '1º Lugar — Vitória!'
        : `${lastRacePosition}º Lugar`;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-veloster-navy/75 backdrop-blur-md">
      <div className="glass-panel rounded-3xl p-6 sm:p-8 short:p-4 w-full max-w-md text-center border-veloster-gold/30 shadow-2xl space-y-5 short:space-y-2.5">
        <div className="flex flex-col items-center">
          <img
            src="./images/veloster-logo.png"
            alt="Veloster"
            className="w-36 sm:w-44 short:w-28 h-auto object-contain -my-2 drop-shadow-[0_4px_16px_rgba(255,122,24,0.35)]"
            draggable={false}
          />
          <div className="inline-flex items-center justify-center w-11 h-11 short:w-9 short:h-9 rounded-2xl bg-veloster-gold/15 border border-veloster-gold/40 mx-auto shadow-gold mt-2">
            <Flag className="w-5 h-5 text-veloster-gold" />
          </div>
        </div>

        <div>
          <div className="text-xs font-bold uppercase tracking-[0.22em] text-veloster-amber">
            {modeTitle}
          </div>
          <h2 className="font-display text-2xl sm:text-3xl short:text-xl font-black text-white mt-0.5">
            {city.name}
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">{vehicle.name}</p>
        </div>

        <div className="rounded-2xl bg-veloster-navy/90 border border-white/10 py-4 short:py-2.5 px-4">
          <div className="text-[10px] uppercase tracking-[0.2em] text-slate-400">Tempo Final</div>
          <div className="font-mono text-3xl sm:text-4xl short:text-2xl font-black text-veloster-gold mt-1 tabular-nums">
            {formatRaceTime(lastFinishTimeMs ?? 0)}
          </div>
          <div className="text-[11px] text-emerald-400 mt-1">
            {gameMode === 'career' && won
              ? `Carreira: ${careerCompletedCities.length}/${CITIES_REGISTRY.length} etapas concluídas`
              : 'Tempo registrado no ranking automaticamente'}
          </div>
        </div>

        <div className="flex flex-col gap-2">
          {gameMode === 'career' && won && nextCareerCity && (
            <button
              onClick={() => startRace('career', nextCareerCity.id)}
              className="w-full rounded-xl bg-gradient-to-r from-veloster-gold to-veloster-amber py-3 short:py-2 px-5 font-display text-xs sm:text-sm font-black uppercase tracking-wider text-veloster-navy flex items-center justify-center gap-2 shadow-gold hover:brightness-110 transition"
            >
              <span>Próxima Etapa: {nextCareerCity.name}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}

          <button
            onClick={restartRace}
            className="w-full rounded-xl bg-gradient-to-r from-veloster-orange to-veloster-amber py-3 short:py-2 px-5 font-display text-xs sm:text-sm font-black uppercase tracking-wider text-veloster-navy flex items-center justify-center gap-2 shadow-glow hover:brightness-110 transition"
          >
            <RotateCcw className="w-4 h-4" />
            Reiniciar Instantaneamente
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => setScreen('garage')}
              className="glass-panel hover:border-veloster-amber/50 rounded-xl py-2.5 px-4 text-xs font-bold uppercase tracking-wider text-white flex items-center justify-center gap-1.5 transition"
            >
              <Car className="w-4 h-4 text-veloster-amber" />
              Garagem
            </button>
            <button
              onClick={() => setScreen('leaderboard')}
              className="glass-panel hover:border-veloster-gold/50 rounded-xl py-2.5 px-4 text-xs font-bold uppercase tracking-wider text-white flex items-center justify-center gap-1.5 transition"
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
