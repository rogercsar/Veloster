import { ArrowLeft, Bot, Compass, Crown, Play } from 'lucide-react';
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
    <div className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-6 bg-veloster-navy/75 backdrop-blur-md">
      <div className="glass-panel rounded-2xl sm:rounded-3xl p-4 sm:p-7 w-full max-w-3xl border-white/10 shadow-2xl space-y-4 short:space-y-2.5">
        {/* Header */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 sm:gap-3">
            <button
              onClick={() => setScreen('menu')}
              className="rounded-xl bg-white/5 hover:bg-white/10 p-2 sm:p-2.5 text-white transition active:scale-95"
            >
              <ArrowLeft className="w-4 h-4 sm:w-5 sm:h-5 text-veloster-amber" />
            </button>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-[0.22em] text-veloster-amber">
                Escolha o Modo de Jogo
              </div>
              <h2 className="font-display text-lg sm:text-2xl short:text-lg font-black text-white">
                MODO DE CORRIDA
              </h2>
            </div>
          </div>

          <div className="text-right hidden sm:block">
            <div className="text-[10px] uppercase tracking-widest text-slate-400">Distrito Atual</div>
            <div className="font-display text-xs font-bold text-veloster-gold">{city.name}</div>
          </div>
        </div>

        {/* 3 Mode Cards (always 3 columns on landscape & desktop, clean stack on narrow portrait) */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-4">
          {/* 1. CARREIRA */}
          <button
            onClick={() => startRace('career', nextCareerCity.id)}
            className="group relative overflow-hidden rounded-2xl bg-gradient-to-b from-veloster-gold/15 to-veloster-navy/90 border border-veloster-gold/40 hover:border-veloster-gold p-3.5 sm:p-5 short:p-3 text-left flex flex-col justify-between gap-3 short:gap-2 transition hover:-translate-y-0.5 active:scale-[0.98]"
          >
            <div>
              <div className="flex items-center justify-between mb-2 short:mb-1">
                <div className="w-9 h-9 short:w-8 short:h-8 rounded-xl bg-veloster-gold/20 border border-veloster-gold/40 flex items-center justify-center">
                  <Crown className="w-4 h-4 sm:w-5 sm:h-5 text-veloster-gold" />
                </div>
                <span className="font-mono text-[10px] font-bold text-veloster-gold bg-veloster-gold/10 px-2 py-0.5 rounded-full">
                  {careerCompletedCities.length}/{CITIES_REGISTRY.length}
                </span>
              </div>
              <h3 className="font-display text-sm sm:text-lg short:text-sm font-black text-white">
                CARREIRA
              </h3>
              <p className="text-[11px] text-slate-300 mt-1 short:hidden">
                Vença o rival de cada cidade para avançar pelas 6 etapas urbanas.
              </p>
              <div className="text-[10px] font-semibold text-veloster-gold mt-1.5">
                Etapa {careerStageNum}: {nextCareerCity.name}
              </div>
            </div>

            <div className="flex items-center justify-between text-[11px] font-display font-bold uppercase text-veloster-gold pt-2 border-t border-white/10">
              <span>Iniciar Etapa</span>
              <Play className="w-3.5 h-3.5 fill-veloster-gold transition-transform group-hover:translate-x-1" />
            </div>
          </button>

          {/* 2. CONTRA MÁQUINA */}
          <button
            onClick={() => startRace('vs-ai', selectedCityId)}
            className="group relative overflow-hidden rounded-2xl bg-gradient-to-b from-veloster-amber/15 to-veloster-navy/90 border border-veloster-amber/40 hover:border-veloster-amber p-3.5 sm:p-5 short:p-3 text-left flex flex-col justify-between gap-3 short:gap-2 transition hover:-translate-y-0.5 active:scale-[0.98]"
          >
            <div>
              <div className="flex items-center justify-between mb-2 short:mb-1">
                <div className="w-9 h-9 short:w-8 short:h-8 rounded-xl bg-veloster-amber/20 border border-veloster-amber/40 flex items-center justify-center">
                  <Bot className="w-4 h-4 sm:w-5 sm:h-5 text-veloster-amber" />
                </div>
                <span className="font-mono text-[10px] font-bold text-veloster-amber bg-veloster-amber/10 px-2 py-0.5 rounded-full">
                  3 CARROS
                </span>
              </div>
              <h3 className="font-display text-sm sm:text-lg short:text-sm font-black text-white">
                CONTRA MÁQUINA
              </h3>
              <p className="text-[11px] text-slate-300 mt-1 short:hidden">
                Dispute a ponta contra 2 pilotos IA tunados pelas ruas de {city.name}.
              </p>
              <div className="text-[10px] font-semibold text-veloster-amber mt-1.5">
                Duelo direto • {city.name}
              </div>
            </div>

            <div className="flex items-center justify-between text-[11px] font-display font-bold uppercase text-veloster-amber pt-2 border-t border-white/10">
              <span>Correr Agora</span>
              <Play className="w-3.5 h-3.5 fill-veloster-amber transition-transform group-hover:translate-x-1" />
            </div>
          </button>

          {/* 3. TREINO */}
          <button
            onClick={() => startRace('practice', selectedCityId)}
            className="group relative overflow-hidden rounded-2xl bg-gradient-to-b from-sky-500/15 to-veloster-navy/90 border border-sky-400/35 hover:border-sky-400 p-3.5 sm:p-5 short:p-3 text-left flex flex-col justify-between gap-3 short:gap-2 transition hover:-translate-y-0.5 active:scale-[0.98]"
          >
            <div>
              <div className="flex items-center justify-between mb-2 short:mb-1">
                <div className="w-9 h-9 short:w-8 short:h-8 rounded-xl bg-sky-400/20 border border-sky-400/40 flex items-center justify-center">
                  <Compass className="w-4 h-4 sm:w-5 sm:h-5 text-sky-400" />
                </div>
                <span className="font-mono text-[10px] font-bold text-sky-400 bg-sky-400/10 px-2 py-0.5 rounded-full">
                  SOLO
                </span>
              </div>
              <h3 className="font-display text-sm sm:text-lg short:text-sm font-black text-white">
                TREINO
              </h3>
              <p className="text-[11px] text-slate-300 mt-1 short:hidden">
                Pista livre sem adversários para dominar curvas, drift, nitro e bater recordes.
              </p>
              <div className="text-[10px] font-semibold text-sky-400 mt-1.5">
                Livre • {city.name}
              </div>
            </div>

            <div className="flex items-center justify-between text-[11px] font-display font-bold uppercase text-sky-400 pt-2 border-t border-white/10">
              <span>Entrar na Pista</span>
              <Play className="w-3.5 h-3.5 fill-sky-400 transition-transform group-hover:translate-x-1" />
            </div>
          </button>
        </div>
      </div>
    </div>
  );
}
