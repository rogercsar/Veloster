import { useEffect, useState } from 'react';
import { ArrowRight, Award, Car, Coins, Ghost, RotateCcw, Trophy } from 'lucide-react';
import { CITIES_REGISTRY, getCityById, getVehicleById } from '../../game/assetsRegistry';
import { p2pManager, type P2PUiState } from '../../lib/p2pMultiplayer';
import { useGameStore } from '../../store/gameStore';
import { formatRaceTime } from '../../lib/formatters';

export function PostRaceModal() {
  const lastFinishTimeMs = useGameStore((s) => s.lastFinishTimeMs);
  const lastRacePosition = useGameStore((s) => s.lastRacePosition);
  const lastNetCredits = useGameStore((s) => s.lastNetCredits);
  const lastMedal = useGameStore((s) => s.lastMedal);
  const lastNewGhostRecord = useGameStore((s) => s.lastNewGhostRecord);
  const gameMode = useGameStore((s) => s.gameMode);
  const careerCompletedCities = useGameStore((s) => s.careerCompletedCities);
  const selectedCityId = useGameStore((s) => s.selectedCityId);
  const selectedVehicleId = useGameStore((s) => s.selectedVehicleId);
  const startRace = useGameStore((s) => s.startRace);
  const restartRace = useGameStore((s) => s.restartRace);
  const setScreen = useGameStore((s) => s.setScreen);

  const [p2p, setP2P] = useState<P2PUiState>(() => p2pManager.getState());
  useEffect(() => p2pManager.subscribe(setP2P), []);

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

  const medalLabel =
    lastMedal === 'gold' ? 'Ouro' : lastMedal === 'silver' ? 'Prata' : 'Bronze';
  const medalClass =
    lastMedal === 'gold'
      ? 'text-veloster-gold border-veloster-gold/50 bg-veloster-gold/15'
      : lastMedal === 'silver'
        ? 'text-slate-200 border-slate-300/40 bg-slate-300/10'
        : 'text-amber-500 border-amber-500/40 bg-amber-500/10';

  const p2pDiffSec =
    gameMode === 'p2p' && lastFinishTimeMs !== null && p2p.opponentFinishTimeMs !== null
      ? (lastFinishTimeMs - p2p.opponentFinishTimeMs) / 1000
      : null;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-3 bg-veloster-navy/75 backdrop-blur-md">
      <div className="glass-panel rounded-2xl p-4 sm:p-5 w-full max-w-[310px] sm:max-w-xs max-h-[92vh] overflow-y-auto text-center border-veloster-gold/30 shadow-2xl space-y-2.5">
        <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2 text-left">
          <div className="min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-veloster-amber leading-none">
              {modeTitle}
            </div>
            <h2 className="font-display text-base font-black text-white truncate mt-0.5">
              {city.name}
            </h2>
            <p className="text-[10px] text-slate-400 truncate">{vehicle.name}</p>
          </div>
          <img
            src="./images/veloster-logo.png"
            alt="Veloster"
            className="h-8 w-auto object-contain shrink-0"
            draggable={false}
          />
        </div>

        <div className="rounded-xl bg-veloster-navy/90 border border-white/10 py-2.5 px-3 space-y-1.5">
          <div className="text-[9px] uppercase tracking-[0.2em] text-slate-400">Tempo Final</div>
          <div className="font-mono text-2xl sm:text-3xl font-black text-veloster-gold tabular-nums leading-none">
            {formatRaceTime(lastFinishTimeMs ?? 0)}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-1 pt-0.5">
            {lastMedal && (
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[9px] font-bold uppercase ${medalClass}`}
              >
                <Award className="w-2.5 h-2.5" />
                {medalLabel}
              </span>
            )}
            {gameMode === 'practice' ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-white/5 border border-white/15 px-2 py-0.5 text-[9px] font-mono text-slate-300">
                Treino (sem CR$)
              </span>
            ) : lastNetCredits >= 0 ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-400/40 px-2 py-0.5 text-[9px] font-mono font-bold text-emerald-300">
                <Coins className="w-2.5 h-2.5" />+{lastNetCredits} CR$
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 border border-rose-400/40 px-2 py-0.5 text-[9px] font-mono font-bold text-rose-300">
                <Coins className="w-2.5 h-2.5" />
                {lastNetCredits} CR$
              </span>
            )}
            {lastNewGhostRecord && (
              <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/15 border border-sky-400/40 px-2 py-0.5 text-[9px] font-bold text-sky-300">
                <Ghost className="w-2.5 h-2.5" />
                Recorde!
              </span>
            )}
          </div>

          {gameMode === 'p2p' && (
            <div className="text-[10px] font-mono text-sky-300">
              {p2pDiffSec !== null
                ? `vs ${p2p.opponentName ?? 'Rival'}: ${p2pDiffSec >= 0 ? '+' : ''}${p2pDiffSec.toFixed(2)}s`
                : `Aguardando ${p2p.opponentName ?? 'Rival'}...`}
            </div>
          )}
        </div>

        <div className="flex flex-col gap-1.5">
          {gameMode === 'career' && won && nextCareerCity && (
            <button
              onClick={() => startRace('career', nextCareerCity.id)}
              className="w-full rounded-xl bg-gradient-to-r from-veloster-gold to-veloster-amber py-2 px-3 font-display text-[11px] font-black uppercase tracking-wider text-veloster-navy flex items-center justify-center gap-1.5 shadow-gold hover:brightness-110 transition"
            >
              <span className="truncate">Próxima: {nextCareerCity.name}</span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0" />
            </button>
          )}

          <button
            onClick={restartRace}
            className="w-full rounded-xl bg-gradient-to-r from-veloster-orange to-veloster-amber py-2 px-3 font-display text-[11px] font-black uppercase tracking-wider text-veloster-navy flex items-center justify-center gap-1.5 shadow-glow hover:brightness-110 transition"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reiniciar
          </button>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              onClick={() => setScreen('garage')}
              className="glass-panel hover:border-veloster-amber/50 rounded-xl py-1.5 px-2.5 text-[10px] font-bold uppercase tracking-wider text-white flex items-center justify-center gap-1 transition"
            >
              <Car className="w-3 h-3 text-veloster-amber" />
              Garagem
            </button>
            <button
              onClick={() => setScreen('leaderboard')}
              className="glass-panel hover:border-veloster-gold/50 rounded-xl py-1.5 px-2.5 text-[10px] font-bold uppercase tracking-wider text-white flex items-center justify-center gap-1 transition"
            >
              <Trophy className="w-3 h-3 text-veloster-gold" />
              Ranking
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
