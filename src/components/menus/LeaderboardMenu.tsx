import { useEffect, useState } from 'react';
import { ArrowLeft, Cloud, HardDrive, Trophy } from 'lucide-react';
import { CITIES_REGISTRY, getVehicleById } from '../../game/assetsRegistry';
import { fetchLeaderboard, type LeaderboardEntry } from '../../lib/supabase';
import { useGameStore } from '../../store/gameStore';
import { formatRaceTime } from '../../lib/formatters';

export function LeaderboardMenu() {
  const selectedCityId = useGameStore((s) => s.selectedCityId);
  const setScreen = useGameStore((s) => s.setScreen);

  const [cityFilter, setCityFilter] = useState<string>(selectedCityId);
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [source, setSource] = useState<'supabase' | 'local'>('local');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchLeaderboard(cityFilter === 'all' ? undefined : cityFilter).then((res) => {
      if (!active) return;
      setEntries(res.entries);
      setSource(res.source);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [cityFilter]);

  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center p-6 bg-veloster-navy/65 backdrop-blur-sm">
      <div className="glass-panel rounded-3xl p-6 md:p-8 w-full max-w-3xl max-h-[88vh] flex flex-col border-white/10 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setScreen('menu')}
              className="rounded-xl bg-white/5 hover:bg-white/10 p-2.5 text-white transition"
            >
              <ArrowLeft className="w-5 h-5 text-veloster-amber" />
            </button>
            <div>
              <h2 className="font-display text-2xl font-black text-white flex items-center gap-2">
                <Trophy className="w-6 h-6 text-veloster-gold" />
                RANKING GLOBAL
              </h2>
              <p className="text-xs text-slate-400">Melhores tempos ponto a ponto</p>
            </div>
          </div>

          <div className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold bg-white/5 border border-white/10 text-slate-300">
            {source === 'supabase' ? (
              <>
                <Cloud className="w-3.5 h-3.5 text-emerald-400" />
                Supabase Online
              </>
            ) : (
              <>
                <HardDrive className="w-3.5 h-3.5 text-veloster-amber" />
                Modo Local (Fallback)
              </>
            )}
          </div>
        </div>

        {/* City Filter Tabs */}
        <div className="flex flex-wrap gap-2 mb-5">
          <button
            onClick={() => setCityFilter('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
              cityFilter === 'all'
                ? 'bg-veloster-amber text-veloster-navy'
                : 'bg-white/5 text-slate-300 hover:bg-white/10'
            }`}
          >
            Todas
          </button>
          {CITIES_REGISTRY.map((c) => (
            <button
              key={c.id}
              onClick={() => setCityFilter(c.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                cityFilter === c.id
                  ? 'bg-veloster-amber text-veloster-navy'
                  : 'bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              {c.name}
            </button>
          ))}
        </div>

        {/* Table */}
        <div className="overflow-y-auto flex-1 pr-1">
          {loading ? (
            <div className="py-12 text-center text-sm text-slate-400">Carregando tempos...</div>
          ) : entries.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-400">
              Nenhum tempo registrado neste distrito ainda. Seja o primeiro!
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="text-[11px] uppercase tracking-wider text-slate-400 border-b border-white/10">
                  <th className="py-2.5 px-3">#</th>
                  <th className="py-2.5 px-3">Piloto</th>
                  <th className="py-2.5 px-3">Veículo</th>
                  <th className="py-2.5 px-3 text-right">Vel. Máx</th>
                  <th className="py-2.5 px-3 text-right">Tempo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-sm">
                {entries.map((entry, idx) => {
                  const vehicle = getVehicleById(entry.vehicle_id);
                  return (
                    <tr key={entry.id} className="hover:bg-white/5 transition">
                      <td className="py-3 px-3 font-display font-bold text-veloster-gold">
                        {idx + 1}
                      </td>
                      <td className="py-3 px-3 font-semibold text-white">{entry.player_name}</td>
                      <td className="py-3 px-3 text-slate-300 text-xs">{vehicle.name}</td>
                      <td className="py-3 px-3 text-right font-mono text-xs text-slate-400">
                        {entry.top_speed_kmh} km/h
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-bold text-veloster-amber">
                        {formatRaceTime(entry.time_ms)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
