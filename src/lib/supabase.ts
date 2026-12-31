import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export interface LeaderboardEntry {
  id: string;
  player_name: string;
  city_id: string;
  vehicle_id: string;
  time_ms: number;
  top_speed_kmh: number;
  created_at: string;
}

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabaseAnonKey &&
    !supabaseUrl.includes('seu-projeto') &&
    !supabaseAnonKey.includes('sua-chave')
);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl!, supabaseAnonKey!, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    })
  : null;

const LOCAL_LEADERBOARD_KEY = 'veloster_local_leaderboard_v1';

function readLocalLeaderboard(): LeaderboardEntry[] {
  try {
    const raw = localStorage.getItem(LOCAL_LEADERBOARD_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as LeaderboardEntry[];
    return Array.isArray(parsed) ? parsed.filter((e) => !e.id?.startsWith('seed-')) : [];
  } catch {
    return [];
  }
}

function writeLocalLeaderboard(entries: LeaderboardEntry[]): void {
  try {
    localStorage.setItem(LOCAL_LEADERBOARD_KEY, JSON.stringify(entries.slice(0, 100)));
  } catch {
    // ignore storage failures
  }
}

export async function fetchLeaderboard(cityId?: string): Promise<{
  entries: LeaderboardEntry[];
  source: 'supabase' | 'local';
}> {
  if (supabase) {
    try {
      let query = supabase
        .from('race_results')
        .select('id, player_name, city_id, vehicle_id, time_ms, top_speed_kmh, created_at')
        .order('time_ms', { ascending: true })
        .limit(25);

      if (cityId) {
        query = query.eq('city_id', cityId);
      }

      const { data, error } = await query;
      if (!error && data) {
        return { entries: data as LeaderboardEntry[], source: 'supabase' };
      }
    } catch {
      // Fallback to localStorage seamlessly
    }
  }

  const all = readLocalLeaderboard();
  const filtered = cityId ? all.filter((e) => e.city_id === cityId) : all;
  filtered.sort((a, b) => a.time_ms - b.time_ms);
  return { entries: filtered.slice(0, 25), source: 'local' };
}

export async function submitRaceResult(params: {
  playerName: string;
  cityId: string;
  vehicleId: string;
  timeMs: number;
  topSpeedKmh: number;
}): Promise<{ savedTo: 'supabase' | 'local'; entry: LeaderboardEntry }> {
  const cleanName = params.playerName.trim().slice(0, 24) || 'Piloto';

  if (supabase) {
    try {
      const { data: authData } = await supabase.auth.getUser();
      const { data, error } = await supabase
        .from('race_results')
        .insert({
          user_id: authData.user?.id ?? null,
          player_name: cleanName,
          city_id: params.cityId,
          vehicle_id: params.vehicleId,
          time_ms: Math.round(params.timeMs),
          top_speed_kmh: Math.round(params.topSpeedKmh),
        })
        .select('id, player_name, city_id, vehicle_id, time_ms, top_speed_kmh, created_at')
        .single();

      if (!error && data) {
        return { savedTo: 'supabase', entry: data as LeaderboardEntry };
      }
    } catch {
      // Fallback to localStorage
    }
  }

  const entry: LeaderboardEntry = {
    id: `local-${Date.now()}`,
    player_name: cleanName,
    city_id: params.cityId,
    vehicle_id: params.vehicleId,
    time_ms: Math.round(params.timeMs),
    top_speed_kmh: Math.round(params.topSpeedKmh),
    created_at: new Date().toISOString(),
  };

  const current = readLocalLeaderboard();
  current.push(entry);
  current.sort((a, b) => a.time_ms - b.time_ms);
  writeLocalLeaderboard(current);

  return { savedTo: 'local', entry };
}
