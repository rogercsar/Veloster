import { useEffect, useState } from 'react';
import { getCityById } from '../../game/assetsRegistry';
import { playRaceStartCountdown } from '../../game/soundEffects';
import { useGameStore } from '../../store/gameStore';

type CountdownStep = '3' | '2' | '1' | 'GO!' | null;

export function RaceCountdown() {
  const raceRunId = useGameStore((s) => s.raceRunId);
  const selectedCityId = useGameStore((s) => s.selectedCityId);
  const finishCountdown = useGameStore((s) => s.finishCountdown);
  const [step, setStep] = useState<CountdownStep>('3');

  const city = getCityById(selectedCityId);

  useEffect(() => {
    setStep('3');
    playRaceStartCountdown();

    const t1 = window.setTimeout(() => setStep('2'), 800);
    const t2 = window.setTimeout(() => setStep('1'), 1600);
    const t3 = window.setTimeout(() => {
      setStep('GO!');
      finishCountdown();
    }, 2400);
    const t4 = window.setTimeout(() => setStep(null), 3150);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      window.clearTimeout(t4);
    };
  }, [raceRunId, finishCountdown]);

  if (!step) return null;

  const isGo = step === 'GO!';
  const ringStyle =
    step === '3'
      ? 'border-rose-500 text-rose-400 shadow-[0_0_40px_rgba(244,63,94,0.5)]'
      : step === '2'
        ? 'border-veloster-amber text-veloster-amber shadow-[0_0_40px_rgba(255,122,24,0.55)]'
        : step === '1'
          ? 'border-veloster-gold text-veloster-gold shadow-[0_0_45px_rgba(234,179,8,0.6)]'
          : 'border-emerald-400 text-emerald-400 shadow-[0_0_55px_rgba(52,211,153,0.75)]';

  return (
    <div
      className={`pointer-events-none fixed inset-0 z-40 flex flex-col items-center justify-center transition-opacity duration-300 ${
        isGo ? 'bg-transparent' : 'bg-veloster-navy/35 backdrop-blur-[2px]'
      }`}
    >
      <div
        key={step}
        className={`glass-panel rounded-full w-32 h-32 sm:w-44 sm:h-44 short:w-28 short:h-28 border-4 flex items-center justify-center transition-transform duration-200 ${ringStyle} ${
          isGo ? 'scale-110' : 'scale-100'
        }`}
      >
        <span className="font-display text-5xl sm:text-7xl short:text-4xl font-black tracking-tight">
          {step}
        </span>
      </div>

      {!isGo && (
        <div className="mt-4 glass-panel rounded-full px-4 py-1.5 text-center">
          <span className="font-display text-xs sm:text-sm font-bold uppercase tracking-[0.22em] text-white">
            {city.name}
          </span>
        </div>
      )}
    </div>
  );
}
