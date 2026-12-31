-- ============================================================================
-- VELOSTER — Supabase Schema (PostgreSQL + Auth + RLS)
-- ============================================================================

create extension if not exists "pgcrypto";

-- 1. Perfis de Jogadores
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default 'Piloto' check (char_length(display_name) between 2 and 24),
  selected_vehicle_id text not null default 'gt-endurance-car',
  settings jsonb not null default '{"graphicsQuality":"high","steeringSensitivity":1,"showMinimap":true,"soundEnabled":true}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Carros Desbloqueados por Jogador
create table if not exists public.unlocked_vehicles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  vehicle_id text not null,
  unlocked_at timestamptz not null default now(),
  unique (user_id, vehicle_id)
);

-- 3. Resultados de Corrida / Ranking Global
create table if not exists public.race_results (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  player_name text not null check (char_length(player_name) between 1 and 24),
  city_id text not null,
  vehicle_id text not null,
  time_ms integer not null check (time_ms > 1000 and time_ms < 3600000),
  top_speed_kmh integer not null default 0 check (top_speed_kmh >= 0 and top_speed_kmh <= 500),
  created_at timestamptz not null default now()
);

create index if not exists idx_race_results_city_time
  on public.race_results (city_id, time_ms asc);

create index if not exists idx_race_results_user
  on public.race_results (user_id);

-- 4. View de Melhores Tempos por Cidade
create or replace view public.city_leaderboard as
select
  id,
  player_name,
  city_id,
  vehicle_id,
  time_ms,
  top_speed_kmh,
  created_at,
  row_number() over (partition by city_id order by time_ms asc) as rank
from public.race_results;

-- ============================================================================
-- Row Level Security (RLS)
-- ============================================================================
alter table public.profiles enable row level security;
alter table public.unlocked_vehicles enable row level security;
alter table public.race_results enable row level security;

-- Profiles: leitura pública, escrita apenas pelo próprio dono
drop policy if exists "profiles_select_public" on public.profiles;
create policy "profiles_select_public"
  on public.profiles for select
  using (true);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
  on public.profiles for insert
  with check (auth.uid() = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- Unlocked vehicles: apenas o próprio jogador visualiza e desbloqueia
drop policy if exists "unlocked_vehicles_select_own" on public.unlocked_vehicles;
create policy "unlocked_vehicles_select_own"
  on public.unlocked_vehicles for select
  using (auth.uid() = user_id);

drop policy if exists "unlocked_vehicles_insert_own" on public.unlocked_vehicles;
create policy "unlocked_vehicles_insert_own"
  on public.unlocked_vehicles for insert
  with check (auth.uid() = user_id);

-- Race results: leitura pública para o ranking; inserção permitida para autenticados ou convidados
drop policy if exists "race_results_select_public" on public.race_results;
create policy "race_results_select_public"
  on public.race_results for select
  using (true);

drop policy if exists "race_results_insert_any" on public.race_results;
create policy "race_results_insert_any"
  on public.race_results for insert
  with check (user_id is null or auth.uid() = user_id);
