import { Flame } from 'lucide-react';
import { useGameStore } from '../../store/gameStore';

interface SpeedometerProps {
  compact?: boolean;
}

export function Speedometer({ compact = false }: SpeedometerProps) {
  const speedKmh = useGameStore((s) => s.telemetry.speedKmh);
  const rpm = useGameStore((s) => s.telemetry.rpm);
  const gear = useGameStore((s) => s.telemetry.gear);
  const nitro = useGameStore((s) => s.telemetry.nitro);
  const isNitroActive = useGameStore((s) => s.telemetry.isNitroActive);
  const isDrifting = useGameStore((s) => s.telemetry.isDrifting);

  const gearLabel = gear === -1 ? 'R' : String(gear);
  const rpmBars = compact ? 10 : 12;
  const activeBars = Math.round(rpm * rpmBars);

  if (compact) {
    return (
      <div className="glass-panel rounded-xl px-3 py-2 w-36 shadow-xl border-white/10">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-baseline gap-1">
            <span className="font-display text-2xl font-black tracking-tight text-white tabular-nums leading-none">
              {String(speedKmh).padStart(3, '0')}
            </span>
            <span className="text-[8px] font-bold uppercase text-slate-400">KM/H</span>
          </div>

          <div className="w-6 h-6 rounded-md bg-veloster-navy/90 border border-veloster-gold/50 flex items-center justify-center">
            <span className="font-display text-xs font-bold text-veloster-gold">{gearLabel}</span>
          </div>
        </div>

        {/* Compact Nitro Bar */}
        <div className="mt-1.5 flex items-center gap-1.5">
          <Flame className="w-3 h-3 text-veloster-amber shrink-0" />
          <div className="h-1.5 flex-1 rounded-full bg-slate-900/90 overflow-hidden border border-white/10">
            <div
              className={`h-full rounded-full transition-all duration-75 ${
                isNitroActive
                  ? 'bg-gradient-to-r from-sky-400 via-veloster-amber to-veloster-gold'
                  : 'bg-gradient-to-r from-veloster-orange to-veloster-gold'
              }`}
              style={{ width: `${nitro}%` }}
            />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="glass-panel rounded-2xl px-4 py-3 w-56 shadow-2xl border-white/10">
      {/* RPM Tachometer Strip */}
      <div className="flex items-end gap-1 h-3 mb-2">
        {Array.from({ length: rpmBars }).map((_, i) => {
          const active = i < activeBars;
          const isRedline = i >= rpmBars - 3;
          const isMid = i >= rpmBars - 5 && !isRedline;
          return (
            <div
              key={i}
              className="flex-1 rounded-sm transition-all duration-75"
              style={{
                height: `${45 + (i / rpmBars) * 55}%`,
                backgroundColor: active
                  ? isRedline
                    ? '#ef4444'
                    : isMid
                      ? '#ff7a18'
                      : '#eab308'
                  : 'rgba(255,255,255,0.08)',
              }}
            />
          );
        })}
      </div>

      {/* Digital Speed + Gear */}
      <div className="flex items-baseline justify-between">
        <div>
          <div className="font-display text-4xl font-black tracking-tight text-white tabular-nums leading-none">
            {String(speedKmh).padStart(3, '0')}
          </div>
          <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-slate-400 mt-0.5">
            KM/H
          </div>
        </div>

        <div className="flex flex-col items-end">
          <div className="w-9 h-9 rounded-lg bg-veloster-navy/90 border border-veloster-gold/40 flex items-center justify-center shadow-gold">
            <span className="font-display text-xl font-bold text-veloster-gold">{gearLabel}</span>
          </div>
          {isDrifting && (
            <span className="text-[9px] font-bold tracking-widest uppercase text-veloster-amber mt-0.5 animate-pulse">
              DRIFT
            </span>
          )}
        </div>
      </div>

      {/* Nitro Bar */}
      <div className="mt-2.5">
        <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-widest mb-1">
          <span className="flex items-center gap-1 text-veloster-amber">
            <Flame className="w-3 h-3" />
            Nitro
          </span>
          <span className="font-mono text-slate-300">{nitro}%</span>
        </div>
        <div className="h-2 w-full rounded-full bg-slate-900/90 overflow-hidden border border-white/10">
          <div
            className={`h-full rounded-full transition-all duration-75 ${
              isNitroActive
                ? 'bg-gradient-to-r from-sky-400 via-veloster-amber to-veloster-gold shadow-glow'
                : 'bg-gradient-to-r from-veloster-orange to-veloster-gold'
            }`}
            style={{ width: `${nitro}%` }}
          />
        </div>
      </div>
    </div>
  );
}
