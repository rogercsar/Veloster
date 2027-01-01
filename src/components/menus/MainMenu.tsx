import { useEffect, useState } from 'react';
import { Car, ChevronLeft, ChevronRight, Coins, Download, MapPin, Play, Settings, Trophy } from 'lucide-react';
import { CITIES_REGISTRY, getCityById, getVehicleById } from '../../game/assetsRegistry';
import { RadioWidget } from '../hud/RadioWidget';
import { useGameStore } from '../../store/gameStore';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function MainMenu() {
  const selectedVehicleId = useGameStore((s) => s.selectedVehicleId);
  const selectedCityId = useGameStore((s) => s.selectedCityId);
  const credits = useGameStore((s) => s.credits);
  const selectCity = useGameStore((s) => s.selectCity);
  const setScreen = useGameStore((s) => s.setScreen);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => setInstallPrompt(null);
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const handleInstallPwa = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice.outcome === 'accepted') setInstallPrompt(null);
  };

  const vehicle = getVehicleById(selectedVehicleId);
  const city = getCityById(selectedCityId);
  const cityIndex = Math.max(
    0,
    CITIES_REGISTRY.findIndex((c) => c.id === selectedCityId)
  );

  const cycleCity = (delta: number) => {
    const next = (cityIndex + delta + CITIES_REGISTRY.length) % CITIES_REGISTRY.length;
    selectCity(CITIES_REGISTRY[next].id);
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between px-4 py-3 sm:px-6 sm:py-4 lg:px-10 lg:py-7">
      {/* AAA Top Bar: Prominent Logo (Left) + Sleek Horizontal Nav Pills (Right) */}
      <div className="flex items-start justify-between gap-3">
        <div className="relative -ml-1 -mt-1 sm:-ml-2 sm:-mt-2">
          {/* Subtle dark contrast glow behind logo so it pops against bright skies */}
          <div className="pointer-events-none absolute inset-0 -inset-x-4 rounded-full bg-veloster-navy/65 blur-xl" />
          <img
            src="./images/veloster-logo.png"
            alt="Veloster Urban Racing"
            className="relative h-16 sm:h-24 lg:h-32 short:h-16 w-auto object-contain drop-shadow-[0_6px_26px_rgba(255,122,24,0.65)] brightness-105 contrast-110"
            draggable={false}
          />
        </div>

        <nav className="pointer-events-auto flex items-center gap-1.5 sm:gap-2">
          {/* Player Credits Balance Pill */}
          <div className="glass-panel rounded-xl px-2.5 py-2 sm:px-3 sm:py-2.5 flex items-center gap-1.5 border-veloster-gold/35">
            <Coins className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-veloster-gold shrink-0" />
            <span className="font-mono text-[11px] sm:text-xs font-black text-veloster-gold tabular-nums">
              CR$ {credits.toLocaleString('pt-BR')}
            </span>
          </div>

          {installPrompt && (
            <button
              onClick={handleInstallPwa}
              className="glass-panel border-veloster-amber/60 hover:bg-veloster-amber/20 rounded-xl px-3 py-2 sm:px-3.5 sm:py-2.5 flex items-center gap-1.5 text-veloster-amber transition active:scale-95"
            >
              <Download className="w-4 h-4" />
              <span className="font-display text-[11px] sm:text-xs font-bold uppercase tracking-wider">
                Instalar
              </span>
            </button>
          )}

          <button
            onClick={() => setScreen('garage')}
            aria-label="Garagem"
            title="Garagem"
            className="glass-panel hover:border-veloster-amber/60 rounded-xl p-2 sm:p-2.5 flex items-center justify-center text-slate-100 transition active:scale-95"
          >
            <Car className="w-4 h-4 sm:w-5 sm:h-5 text-veloster-amber" />
          </button>

          <button
            onClick={() => setScreen('leaderboard')}
            aria-label="Ranking"
            title="Ranking"
            className="glass-panel hover:border-veloster-gold/60 rounded-xl p-2 sm:p-2.5 flex items-center justify-center text-slate-100 transition active:scale-95"
          >
            <Trophy className="w-4 h-4 sm:w-5 sm:h-5 text-veloster-gold" />
          </button>

          <button
            onClick={() => setScreen('settings')}
            aria-label="Configurações"
            title="Configurações"
            className="glass-panel hover:border-white/30 rounded-xl p-2 sm:p-2.5 flex items-center justify-center text-slate-200 transition active:scale-95"
          >
            <Settings className="w-4 h-4 sm:w-5 sm:h-5 text-slate-300" />
          </button>
        </nav>
      </div>

      {/* Center stays 100% OPEN so the 3D Car & Live City shine cleanly */}

      {/* AAA Bottom Dock: District Switcher + Online Radio (Left) & Bold PLAY CTA (Right) */}
      <div className="flex items-end justify-between gap-3">
        {/* Bottom-Left: District Switcher + Active Car + Online Radio */}
        <div className="pointer-events-auto flex flex-col gap-1.5">
          {/* Active Car subtle label */}
          <div className="flex items-center gap-2 px-1">
            <span className="w-1.5 h-1.5 rounded-full bg-veloster-amber shadow-glow" />
            <span className="font-display text-xs sm:text-sm font-bold text-white drop-shadow">
              {vehicle.name}
            </span>
            <span className="font-mono text-[10px] sm:text-xs text-veloster-gold">
              {vehicle.stats.topSpeedKmh} KM/H
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Sleek Single-Row District Selector (< City Name >) */}
            <div className="glass-panel rounded-xl px-2 py-1.5 sm:px-3 sm:py-2 flex items-center gap-2 sm:gap-3">
              <button
                onClick={() => cycleCity(-1)}
                aria-label="Distrito anterior"
                className="p-1 rounded-lg hover:bg-white/10 text-slate-300 hover:text-veloster-amber transition active:scale-90"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <div className="min-w-[115px] sm:min-w-[165px] text-center">
                <div className="flex items-center justify-center gap-1 text-[9px] uppercase tracking-[0.2em] text-veloster-gold font-bold">
                  <MapPin className="w-2.5 h-2.5" />
                  Distrito {cityIndex + 1}/{CITIES_REGISTRY.length}
                </div>
                <div className="font-display text-xs sm:text-sm font-bold text-white truncate">
                  {city.name}
                </div>
              </div>

              <button
                onClick={() => cycleCity(1)}
                aria-label="Próximo distrito"
                className="p-1 rounded-lg hover:bg-white/10 text-slate-300 hover:text-veloster-amber transition active:scale-90"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {/* Online Radio Player */}
            <RadioWidget compact />
          </div>
        </div>

        {/* Bottom-Right: Iconic AAA Racing PLAY Button -> Opens Mode Selection */}
        <button
          onClick={() => setScreen('mode-select')}
          className="pointer-events-auto group racing-skew rounded-xl bg-gradient-to-r from-veloster-orange via-veloster-amber to-veloster-gold px-7 py-3 sm:px-10 sm:py-4 shadow-glow transition hover:scale-[1.03] active:scale-[0.97]"
        >
          <div className="racing-unskew flex items-center gap-2.5">
            <span className="font-display text-base sm:text-xl font-black tracking-wider text-veloster-navy">
              JOGAR
            </span>
            <Play className="w-4 h-4 sm:w-5 sm:h-5 text-veloster-navy fill-veloster-navy transition-transform group-hover:translate-x-0.5" />
          </div>
        </button>
      </div>
    </div>
  );
}
