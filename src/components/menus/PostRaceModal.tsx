import { useEffect, useState } from 'react';
import { ArrowRight, Award, Car, Coins, Flag, Ghost, RotateCcw, Trophy } from 'lucide-react';
import { CITIES_REGISTRY, getCityById, getVehicleById } from '../../game/assetsRegistry';
import { p2pManager, type P2PUiState } from '../../lib/p2pMultiplayer';
import { useGameStore } from '../../store/gameStore';
import { formatRaceTime } from '../../lib/formatters';

export function PostRaceModal() {
  const lastFinishTimeMs = useGameStore((s) => s.lastFinishTimeMs);
  const lastRacePosition = useGameStore((s) => s.lastRacePosition);
  const lastCreditsEarned = useGameStore((s) => s.lastCreditsEarned);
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
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-veloster-navy/75 backdrop-blur-md">
      <div className="glass-panel rounded-3xl p-5 sm:p-7 short:p-3.5 w-full max-w-md max-h-[94vh] overflow-y-auto text-center border-veloster-gold/30 shadow-2xl space-y-4 short:space-y-2">
        <div className="flex flex-col items-center">
          <img
            src="./images/veloster-logo.png"
            alt="Veloster"
            className="w-32 sm:w-40 short:w-24 h-auto object-contain -my-2 drop-shadow-[0_4px_16px_rgba(255,122,24,0.35)]"
            draggable={false}
          />
          <div className="inline-flex items-center justify-center w-10 h-10 short:w-8 short:h-8 rounded-2xl bg-veloster-gold/15 border border-veloster-gold/40 mx-auto shadow-gold mt-1.5">
            <Flag className="w-5 h-5 text-veloster-gold" />
          </div>
        </div>

        <div>
          <div className="text-xs font-bold uppercase tracking-[0.22em] text-veloster-amber">
            {modeTitle}
          </div>
          <h2 className="font-display text-xl sm:text-2xl short:text-lg font-black text-white mt-0.5">
            {city.name}
          </h2>
          <p className="text-xs text-slate-400">{vehicle.name}</p>
        </div>

        <div className="rounded-2xl bg-veloster-navy/90 border border-white/10 py-3.5 short:py-2 px-4 space-y-2">
          <div className="text-[10px] uppercase tracking-[0.2em] text-slate-400">Tempo Final</div>
          <div className="font-mono text-3xl sm:text-4xl short:text-2xl font-black text-veloster-gold tabular-nums">
            {formatRaceTime(lastFinishTimeMs ?? 0)}
          </div>

          {/* Rewards & Medals Strip */}
          <div className="flex flex-wrap items-center justify-center gap-1.5 pt-1">
            {lastMedal && (
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase ${medalClass}`}
              >
                <Award className="w-3 h-3" />
                {medalLabel}
              </span>
            )}
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-400/40 px-2.5 py-0.5 text-[10px] font-mono font-bold text-emerald-300">
              <Coins className="w-3 h-3" />+{lastCreditsEarned} CR$
            </span>
            {lastNewGhostRecord && (
              <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/15 border border-sky-400/40 px-2.5 py-0.5 text-[10px] font-bold text-sky-300">
                <Ghost className="w-3 h-3" />
                Novo Recorde Ghost!
              </span>
            )}
          </div>

          {/* Online P2P Rival Time Comparison */}
          {gameMode === 'p2p' && (
            <div className="text-[11px] font-mono text-sky-300 pt-1">
              {p2pDiffSec !== null
                ? `Diferença p/ ${p2p.opponentName ?? 'Rival'}: ${p2pDiffSec >= 0 ? '+' : ''}${p2pDiffSec.toFixed(2)}s`
                : `Aguardando ${p2p.opponentName ?? 'Rival'} cruzar a linha...`}
            </div>
          )}
        </div>

        <div className="flex flex-col gap-2">
          {gameMode === 'career' && won && nextCareerCity && (
            <button
              onClick={() => startRace('career', nextCareerCity.id)}
              className="w-full rounded-xl bg-gradient-to-r from-veloster-gold to-veloster-amber py-2.5 short:py-2 px-4 font-display text-xs sm:text-sm font-black uppercase tracking-wider text-veloster-navy flex items-center justify-center gap-2 shadow-gold hover:brightness-110 transition"
            >
              <span>Próxima Etapa: {nextCareerCity.name}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}

          <button
            onClick={restartRace}
            className="w-full rounded-xl bg-gradient-to-r from-veloster-orange to-veloster-amber py-2.5 short:py-2 px-4 font-display text-xs sm:text-sm font-black uppercase tracking-wider text-veloster-navy flex items-center justify-center gap-2 shadow-glow hover:brightness-110 transition"
          >
            <RotateCcw className="w-4 h-4" />
            Reiniciar Instantaneamente
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => setScreen('garage')}
              className="glass-panel hover:border-veloster-amber/50 rounded-xl py-2 px-4 text-xs font-bold uppercase tracking-wider text-white flex items-center justify-center gap-1.5 transition"
            >
              <Car className="w-4 h-4 text-veloster-amber" />
              Garagem
            </button>
            <button
              onClick={() => setScreen('leaderboard')}
              className="glass-panel hover:border-veloster-gold/50 rounded-xl py-2 px-4 text-xs font-bold uppercase tracking-wider text-white flex items-center justify-center gap-1.5 transition"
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
