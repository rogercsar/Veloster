import { ArrowLeft, Bot, Compass, Crown, Mic, Play, Wifi } from 'lucide-react';
import { CITIES_REGISTRY, getCityById } from '../../game/assetsRegistry';
import { useGameStore } from '../../store/gameStore';

export function ModeSelectModal() {
  const selectedCityId = useGameStore((s) => s.selectedCityId);
  const careerCompletedCities = useGameStore((s) => s.careerCompletedCities);
  const startRace = useGameStore((s) => s.startRace);
  const setScreen = useGameStore((s) => s.setScreen);

  const city = getCityById(selectedCityId);
  const nextCareerCity =
    CITIES_REGISTRY.find((c) => !careerCompletedCities.includes(c.id)) ?? CITIES_REGISTRY[0];
  const careerStageNum = Math.min(careerCompletedCities.length + 1, CITIES_REGISTRY.length);

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-2.5 sm:p-5 bg-veloster-navy/75 backdrop-blur-md">
      <div className="glass-panel rounded-2xl sm:rounded-3xl p-3.5 sm:p-6 short:p-3 w-full max-w-4xl max-h-[94vh] overflow-y-auto border-white/10 shadow-2xl space-y-3 short:space-y-2">
        {/* Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <button
              onClick={() => setScreen('menu')}
              className="rounded-xl bg-white/5 hover:bg-white/10 p-2 text-white transition active:scale-95"
            >
              <ArrowLeft className="w-4 h-4 text-veloster-amber" />
            </button>
            <div>
              <div className="text-[9px] sm:text-[10px] font-bold uppercase tracking-[0.22em] text-veloster-amber">
                Escolha o Modo de Jogo
              </div>
              <h2 className="font-display text-base sm:text-xl short:text-sm font-black text-white leading-tight">
                MODO DE CORRIDA
              </h2>
            </div>
          </div>

          <div className="text-right">
            <div className="text-[9px] uppercase tracking-widest text-slate-400">Distrito</div>
            <div className="font-display text-[11px] sm:text-xs font-bold text-veloster-gold">
              {city.name}
            </div>
          </div>
        </div>

        {/* 4 Mode Cards: single horizontal 4-column row on landscape mobile (852x393) & desktop */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3">
          {/* 1. CARREIRA */}
          <button
            onClick={() => startRace('career', nextCareerCity.id)}
            className="group relative overflow-hidden rounded-xl sm:rounded-2xl bg-gradient-to-b from-veloster-gold/15 to-veloster-navy/90 border border-veloster-gold/40 hover:border-veloster-gold p-2.5 sm:p-4 short:p-2.5 text-left flex flex-col justify-between gap-2 transition hover:-translate-y-0.5 active:scale-[0.98]"
          >
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <div className="w-7 h-7 sm:w-9 sm:h-9 short:w-7 short:h-7 rounded-lg bg-veloster-gold/20 border border-veloster-gold/40 flex items-center justify-center">
                  <Crown className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-veloster-gold" />
                </div>
                <span className="font-mono text-[9px] font-bold text-veloster-gold bg-veloster-gold/10 px-1.5 py-0.5 rounded-full">
                  {careerCompletedCities.length}/{CITIES_REGISTRY.length}
                </span>
              </div>
              <h3 className="font-display text-xs sm:text-sm font-black text-white">CARREIRA</h3>
              <p className="text-[10px] text-slate-300 mt-1 hidden md:block short:hidden">
                Vença o rival de cada cidade para avançar nas 6 etapas.
              </p>
              <div className="text-[9px] sm:text-[10px] font-semibold text-veloster-gold mt-1 truncate">
                Etapa {careerStageNum}: {nextCareerCity.name}
              </div>
            </div>

            <div className="flex items-center justify-between text-[10px] font-display font-bold uppercase text-veloster-gold pt-1.5 border-t border-white/10">
              <span>Iniciar</span>
              <Play className="w-3 h-3 fill-veloster-gold" />
            </div>
          </button>

          {/* 2. CONTRA MÁQUINA */}
          <button
            onClick={() => startRace('vs-ai', selectedCityId)}
            className="group relative overflow-hidden rounded-xl sm:rounded-2xl bg-gradient-to-b from-veloster-amber/15 to-veloster-navy/90 border border-veloster-amber/40 hover:border-veloster-amber p-2.5 sm:p-4 short:p-2.5 text-left flex flex-col justify-between gap-2 transition hover:-translate-y-0.5 active:scale-[0.98]"
          >
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <div className="w-7 h-7 sm:w-9 sm:h-9 short:w-7 short:h-7 rounded-lg bg-veloster-amber/20 border border-veloster-amber/40 flex items-center justify-center">
                  <Bot className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-veloster-amber" />
                </div>
                <span className="font-mono text-[9px] font-bold text-veloster-amber bg-veloster-amber/10 px-1.5 py-0.5 rounded-full">
                  3 CARROS
                </span>
              </div>
              <h3 className="font-display text-xs sm:text-sm font-black text-white">VS MÁQUINA</h3>
              <p className="text-[10px] text-slate-300 mt-1 hidden md:block short:hidden">
                Dispute a ponta contra 2 pilotos IA tunados.
              </p>
              <div className="text-[9px] sm:text-[10px] font-semibold text-veloster-amber mt-1 truncate">
                {city.name}
              </div>
            </div>

            <div className="flex items-center justify-between text-[10px] font-display font-bold uppercase text-veloster-amber pt-1.5 border-t border-white/10">
              <span>Correr</span>
              <Play className="w-3 h-3 fill-veloster-amber" />
            </div>
          </button>

          {/* 3. TREINO */}
          <button
            onClick={() => startRace('practice', selectedCityId)}
            className="group relative overflow-hidden rounded-xl sm:rounded-2xl bg-gradient-to-b from-sky-500/15 to-veloster-navy/90 border border-sky-400/35 hover:border-sky-400 p-2.5 sm:p-4 short:p-2.5 text-left flex flex-col justify-between gap-2 transition hover:-translate-y-0.5 active:scale-[0.98]"
          >
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <div className="w-7 h-7 sm:w-9 sm:h-9 short:w-7 short:h-7 rounded-lg bg-sky-400/20 border border-sky-400/40 flex items-center justify-center">
                  <Compass className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-sky-400" />
                </div>
                <span className="font-mono text-[9px] font-bold text-sky-400 bg-sky-400/10 px-1.5 py-0.5 rounded-full">
                  SOLO
                </span>
              </div>
              <h3 className="font-display text-xs sm:text-sm font-black text-white">TREINO</h3>
              <p className="text-[10px] text-slate-300 mt-1 hidden md:block short:hidden">
                Pista livre para praticar drift, nitro e bater recordes.
              </p>
              <div className="text-[9px] sm:text-[10px] font-semibold text-sky-400 mt-1 truncate">
                Livre • {city.name}
              </div>
            </div>

            <div className="flex items-center justify-between text-[10px] font-display font-bold uppercase text-sky-400 pt-1.5 border-t border-white/10">
              <span>Treinar</span>
              <Play className="w-3 h-3 fill-sky-400" />
            </div>
          </button>

          {/* 4. ONLINE P2P + VOZ */}
          <button
            onClick={() => setScreen('multiplayer')}
            className="group relative overflow-hidden rounded-xl sm:rounded-2xl bg-gradient-to-b from-emerald-500/15 to-veloster-navy/90 border border-emerald-400/40 hover:border-emerald-400 p-2.5 sm:p-4 short:p-2.5 text-left flex flex-col justify-between gap-2 transition hover:-translate-y-0.5 active:scale-[0.98]"
          >
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <div className="w-7 h-7 sm:w-9 sm:h-9 short:w-7 short:h-7 rounded-lg bg-emerald-400/20 border border-emerald-400/40 flex items-center justify-center">
                  <Wifi className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-400" />
                </div>
                <span className="inline-flex items-center gap-0.5 font-mono text-[9px] font-bold text-emerald-300 bg-emerald-400/15 px-1.5 py-0.5 rounded-full">
                  <Mic className="w-2.5 h-2.5" />
                  VOZ
                </span>
              </div>
              <h3 className="font-display text-xs sm:text-sm font-black text-white">ONLINE P2P</h3>
              <p className="text-[10px] text-slate-300 mt-1 hidden md:block short:hidden">
                Corra 1v1 via WebRTC com microfone ao vivo.
              </p>
              <div className="text-[9px] sm:text-[10px] font-semibold text-emerald-300 mt-1 truncate">
                Sala P2P • Áudio
              </div>
            </div>

            <div className="flex items-center justify-between text-[10px] font-display font-bold uppercase text-emerald-400 pt-1.5 border-t border-white/10">
              <span>Lobby</span>
              <Play className="w-3 h-3 fill-emerald-400" />
            </div>
          </button>
        </div>
      </div>
    </div>
  );
}
