import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight, Coins, Lock, Play, Plus } from 'lucide-react';
import { getVehicleById, VEHICLES_REGISTRY } from '../../game/assetsRegistry';
import {
  getEffectiveVehicleStats,
  NEON_PALETTE,
  UPGRADE_COSTS,
  useGameStore,
  VEHICLE_PRICES,
  type VehicleUpgrades,
} from '../../store/gameStore';

function StatBar({ label, value, accent = false }: { label: string; value: number; accent?: boolean }) {
  return (
    <div>
      <div className="flex justify-between text-[9px] sm:text-[10px] mb-0.5">
        <span className="text-slate-400 uppercase tracking-wider">{label}</span>
        <span className="font-mono font-bold text-white">{value}</span>
      </div>
      <div className="h-1 sm:h-1.5 rounded-full bg-slate-900 overflow-hidden border border-white/10">
        <div
          className={`h-full rounded-full transition-all duration-300 ${
            accent
              ? 'bg-gradient-to-r from-veloster-orange to-veloster-gold'
              : 'bg-gradient-to-r from-sky-400 to-veloster-amber'
          }`}
          style={{ width: `${Math.min(100, value)}%` }}
        />
      </div>
    </div>
  );
}

export function GarageMenu() {
  const selectedVehicleId = useGameStore((s) => s.selectedVehicleId);
  const selectVehicle = useGameStore((s) => s.selectVehicle);
  const credits = useGameStore((s) => s.credits);
  const unlockedVehicleIds = useGameStore((s) => s.unlockedVehicleIds);
  const upgrades = useGameStore((s) => s.upgrades);
  const neonColors = useGameStore((s) => s.neonColors);
  const unlockVehicle = useGameStore((s) => s.unlockVehicle);
  const buyUpgrade = useGameStore((s) => s.buyUpgrade);
  const setVehicleNeonColor = useGameStore((s) => s.setVehicleNeonColor);
  const setScreen = useGameStore((s) => s.setScreen);
  const startRace = useGameStore((s) => s.startRace);

  const currentIndex = Math.max(
    0,
    VEHICLES_REGISTRY.findIndex((v) => v.id === selectedVehicleId)
  );
  const vehicle = getVehicleById(selectedVehicleId);
  const isUnlocked = unlockedVehicleIds.includes(vehicle.id);
  const price = VEHICLE_PRICES[vehicle.id] ?? 0;
  const carUpgrades: VehicleUpgrades = upgrades[vehicle.id] ?? { engine: 0, handling: 0, nitro: 0 };
  const effectiveStats = getEffectiveVehicleStats(vehicle.stats, carUpgrades);
  const activeNeon = neonColors[vehicle.id] || vehicle.accentColor;

  const dragStartXRef = useRef<number | null>(null);
  const [dragOffset, setDragOffset] = useState(0);

  const stepVehicle = useCallback(
    (delta: number) => {
      const total = VEHICLES_REGISTRY.length;
      const nextIdx = (currentIndex + delta + total) % total;
      selectVehicle(VEHICLES_REGISTRY[nextIdx].id);
    },
    [currentIndex, selectVehicle]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') stepVehicle(1);
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') stepVehicle(-1);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [stepVehicle]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    dragStartXRef.current = e.clientX;
    setDragOffset(0);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStartXRef.current === null) return;
    setDragOffset(e.clientX - dragStartXRef.current);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStartXRef.current === null) return;
    const dx = e.clientX - dragStartXRef.current;
    dragStartXRef.current = null;
    setDragOffset(0);
    if (dx < -40) stepVehicle(1);
    else if (dx > 40) stepVehicle(-1);
  };

  const upgradeItems: Array<{ key: keyof VehicleUpgrades; label: string }> = [
    { key: 'engine', label: 'Motor' },
    { key: 'handling', label: 'Drift' },
    { key: 'nitro', label: 'Nitro' },
  ];

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between px-4 py-3 sm:px-6 sm:py-4 lg:px-10 lg:py-7">
      {/* Full-screen Horizontal Swipe Layer over the 3D Car */}
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="pointer-events-auto fixed inset-0 z-0 cursor-grab active:cursor-grabbing touch-pan-y"
        aria-label="Arraste para o lado para trocar de veículo"
      />

      {/* Slim Top Bar: Back (Left) + Credits & Counter (Right) */}
      <div className="relative z-10 flex items-center justify-between gap-3">
        <button
          onClick={() => setScreen('menu')}
          className="pointer-events-auto glass-panel hover:border-veloster-amber/50 rounded-xl px-3 py-1.5 sm:px-4 sm:py-2 flex items-center gap-1.5 text-xs font-semibold text-white transition active:scale-95"
        >
          <ArrowLeft className="w-4 h-4 text-veloster-amber" />
          Voltar
        </button>

        <div className="flex items-center gap-2">
          <div className="glass-panel rounded-xl px-3 py-1.5 flex items-center gap-1.5 border-veloster-gold/30">
            <Coins className="w-3.5 h-3.5 text-veloster-gold" />
            <span className="font-mono text-xs font-black text-veloster-gold tabular-nums">
              CR$ {credits.toLocaleString('pt-BR')}
            </span>
          </div>

          <div className="glass-panel rounded-xl px-3 py-1.5 text-right">
            <span className="font-mono text-[11px] font-bold text-veloster-amber">
              {String(currentIndex + 1).padStart(2, '0')}/
              {String(VEHICLES_REGISTRY.length).padStart(2, '0')}
            </span>
          </div>
        </div>
      </div>

      {/* Subtle Edge Chevrons */}
      <div className="relative z-10 flex items-center justify-between pointer-events-none">
        <button
          onClick={() => stepVehicle(-1)}
          aria-label="Veículo anterior"
          className="pointer-events-auto glass-panel hover:border-veloster-amber/60 rounded-full p-1.5 sm:p-2 text-slate-200 hover:text-veloster-amber transition opacity-75 hover:opacity-100"
        >
          <ChevronLeft className="w-4 h-4 sm:w-5 sm:h-5" />
        </button>
        <button
          onClick={() => stepVehicle(1)}
          aria-label="Próximo veículo"
          className="pointer-events-auto glass-panel hover:border-veloster-amber/60 rounded-full p-1.5 sm:p-2 text-slate-200 hover:text-veloster-amber transition opacity-75 hover:opacity-100"
        >
          <ChevronRight className="w-4 h-4 sm:w-5 sm:h-5" />
        </button>
      </div>

      {/* Bottom Bar: ONLY Vehicle Name (Left) + Compact Specs, Neon & Upgrades Card (Right) */}
      <div className="relative z-10 flex items-end justify-between gap-3">
        {/* Bottom-Left: ONLY the Vehicle Name */}
        <div
          className="transition-transform duration-150 min-w-0"
          style={{ transform: `translateX(${Math.max(-24, Math.min(24, dragOffset * 0.25))}px)` }}
        >
          <h3 className="font-display text-lg sm:text-2xl lg:text-4xl font-black tracking-tight text-white drop-shadow-[0_4px_18px_rgba(0,0,0,0.95)] truncate">
            {vehicle.name}
          </h3>
        </div>

        {/* Bottom-Right: Compact Specs + Neon Picker + Upgrades + Launch/Unlock */}
        <div className="pointer-events-auto glass-panel rounded-xl p-2.5 sm:p-3.5 w-48 sm:w-60 lg:w-64 space-y-2 shrink-0">
          <div className="space-y-1">
            <StatBar
              label={`Vel. ${effectiveStats.topSpeedKmh} km/h`}
              value={Math.round((effectiveStats.topSpeedKmh / 360) * 100)}
              accent
            />
            <StatBar label="Aceleração" value={effectiveStats.acceleration} />
            <StatBar label="Controle" value={effectiveStats.handling} />
            <StatBar label="Nitro" value={effectiveStats.nitroPower} accent />
          </div>

          {/* Neon Underglow Color Swatches */}
          <div className="flex items-center justify-between pt-1 border-t border-white/10">
            <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
              Neon
            </span>
            <div className="flex items-center gap-1">
              {NEON_PALETTE.map((hex) => (
                <button
                  key={hex}
                  onClick={() => setVehicleNeonColor(vehicle.id, hex)}
                  aria-label={`Cor neon ${hex}`}
                  className={`w-3.5 h-3.5 rounded-full border transition ${
                    activeNeon === hex ? 'border-white scale-125' : 'border-white/25 opacity-80'
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
          </div>

          {/* Quick Upgrades (when unlocked) */}
          {isUnlocked && (
            <div className="grid grid-cols-3 gap-1">
              {upgradeItems.map((u) => {
                const lvl = carUpgrades[u.key];
                const cost = UPGRADE_COSTS[lvl];
                const maxed = lvl >= 3;
                const canAfford = !maxed && credits >= cost;
                return (
                  <button
                    key={u.key}
                    disabled={maxed || !canAfford}
                    onClick={() => buyUpgrade(vehicle.id, u.key)}
                    title={maxed ? 'Nível Máximo' : `Upgrade ${u.label}: CR$ ${cost}`}
                    className={`rounded-lg py-1 px-1 text-center border transition ${
                      maxed
                        ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                        : canAfford
                          ? 'bg-white/5 hover:bg-veloster-amber/20 border-veloster-amber/40 text-white'
                          : 'bg-white/5 border-white/10 text-slate-500 opacity-60'
                    }`}
                  >
                    <div className="text-[8px] font-bold uppercase flex items-center justify-center gap-0.5">
                      {!maxed && <Plus className="w-2.5 h-2.5 text-veloster-amber" />}
                      {u.label}
                    </div>
                    <div className="font-mono text-[8px] text-veloster-gold">
                      {maxed ? 'MAX' : `${cost}`}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Primary CTA: Launch or Unlock */}
          {isUnlocked ? (
            <button
              onClick={() => startRace()}
              className="w-full rounded-lg bg-gradient-to-r from-veloster-orange to-veloster-amber py-1.5 sm:py-2 px-3 font-display text-[11px] sm:text-xs font-black uppercase tracking-wider text-veloster-navy flex items-center justify-center gap-1.5 shadow-glow hover:brightness-110 active:scale-95 transition"
            >
              <Play className="w-3.5 h-3.5 fill-veloster-navy" />
              Correr
            </button>
          ) : (
            <button
              onClick={() => unlockVehicle(vehicle.id)}
              disabled={credits < price}
              className={`w-full rounded-lg py-1.5 sm:py-2 px-3 font-display text-[11px] sm:text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5 transition ${
                credits >= price
                  ? 'bg-gradient-to-r from-veloster-gold to-veloster-amber text-veloster-navy shadow-gold hover:brightness-110'
                  : 'bg-slate-800/90 text-slate-400 border border-white/10 cursor-not-allowed'
              }`}
            >
              <Lock className="w-3.5 h-3.5" />
              <span>CR$ {price.toLocaleString('pt-BR')}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
