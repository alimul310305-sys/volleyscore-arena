-- =============================================================================
-- VolleyPulse Pro — Complete Supabase PostgreSQL Schema & Realtime Setup
-- Run this migration in your Supabase SQL Editor or via `supabase db push`.
-- =============================================================================

create extension if not exists "pgcrypto";

-- 1. Tournaments
create table if not exists public.tournaments (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  date date not null,
  end_date date,
  location text,
  description text,
  status text not null default 'upcoming' check (status in ('upcoming', 'in_progress', 'completed')),
  default_match_config jsonb not null default '{}'::jsonb,
  ranking_rules jsonb not null default '{}'::jsonb,
  bracket_preset text not null default 'four_pool_sf',
  bracket_auto_sync boolean not null default true,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Pools
create table if not exists public.pools (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  name text not null,
  display_order integer not null default 0,
  created_at timestamptz not null default now()
);

-- 3. Teams
create table if not exists public.teams (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid references public.tournaments(id) on delete cascade,
  name text not null,
  short_code text not null,
  accent_color text not null default '#3B82F6',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4. Pool Memberships
create table if not exists public.pool_memberships (
  id uuid primary key default gen_random_uuid(),
  pool_id uuid not null references public.pools(id) on delete cascade,
  team_id uuid not null references public.teams(id) on delete cascade,
  seed_order integer not null default 0,
  unique (pool_id, team_id)
);

-- 5. Player Rosters
create table if not exists public.player_rosters (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams(id) on delete cascade,
  jersey_number integer not null check (jersey_number between 0 and 99),
  name text not null,
  position text check (position in ('S', 'OH', 'MB', 'OPP', 'L', 'DS', '')),
  is_captain boolean not null default false,
  is_libero boolean not null default false,
  created_at timestamptz not null default now(),
  unique (team_id, jersey_number)
);

-- 6. Matches
create table if not exists public.matches (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid references public.tournaments(id) on delete cascade,
  pool_id uuid references public.pools(id) on delete set null,
  stage text not null default 'pool' check (stage in ('pool', 'quarterfinal', 'semifinal', 'third_place', 'final', 'friendly')),
  round_label text not null,
  court text,
  match_number integer,
  bracket_slot text check (bracket_slot in ('QF1', 'QF2', 'QF3', 'QF4', 'SF1', 'SF2', 'THIRD', 'FINAL')),
  team_a_id uuid references public.teams(id) on delete set null,
  team_b_id uuid references public.teams(id) on delete set null,
  team_a_name text not null,
  team_b_name text not null,
  team_a_short_code text not null default 'TMA',
  team_b_short_code text not null default 'TMB',
  team_a_color text not null default '#3B82F6',
  team_b_color text not null default '#F97316',
  team_a_placeholder text,
  team_b_placeholder text,
  scheduled_at timestamptz,
  status text not null default 'scheduled' check (status in ('scheduled', 'live', 'between_sets', 'completed')),
  is_paused boolean not null default false,
  config jsonb not null default '{}'::jsonb,
  toss jsonb,
  current_set integer not null default 1 check (current_set between 1 and 5),
  serving_team text not null default 'A' check (serving_team in ('A', 'B')),
  team_a_court_side text not null default 'left' check (team_a_court_side in ('left', 'right')),
  winner text check (winner in ('A', 'B')),
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 7. Set Scores
create table if not exists public.set_scores (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.matches(id) on delete cascade,
  set_number integer not null check (set_number between 1 and 5),
  score_a integer not null default 0 check (score_a between 0 and 60),
  score_b integer not null default 0 check (score_b between 0 and 60),
  target_score integer not null default 25 check (target_score between 1 and 60),
  winner text check (winner in ('A', 'B')),
  is_complete boolean not null default false,
  timeouts_a integer not null default 0 check (timeouts_a between 0 and 2),
  timeouts_b integer not null default 0 check (timeouts_b between 0 and 2),
  first_server text not null default 'A' check (first_server in ('A', 'B')),
  team_a_court_side text not null default 'left' check (team_a_court_side in ('left', 'right')),
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  unique (match_id, set_number)
);

-- 8. Player Rotations (6-position FIVB box per team per set)
create table if not exists public.player_rotations (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.matches(id) on delete cascade,
  set_number integer not null check (set_number between 1 and 5),
  team_side text not null check (team_side in ('A', 'B')),
  pos_1 text not null default '', -- Right Back (Server)
  pos_2 text not null default '', -- Right Front
  pos_3 text not null default '', -- Middle Front
  pos_4 text not null default '', -- Left Front
  pos_5 text not null default '', -- Left Back
  pos_6 text not null default '', -- Middle Back
  starting_lineup jsonb,
  rotation_count integer not null default 0,
  updated_at timestamptz not null default now(),
  unique (match_id, set_number, team_side)
);

-- 9. Timeout Records
create table if not exists public.timeout_records (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.matches(id) on delete cascade,
  set_number integer not null check (set_number between 1 and 5),
  team_side text not null check (team_side in ('A', 'B')),
  score_a integer not null default 0,
  score_b integer not null default 0,
  called_at timestamptz not null default now()
);

-- 10. Match Events (full audit trail for scoring, toss, timeouts, rotations, corrections, undo)
create table if not exists public.match_events (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.matches(id) on delete cascade,
  event_type text not null,
  set_number integer not null default 1,
  team_side text check (team_side in ('A', 'B')),
  description text not null,
  score_a integer not null default 0,
  score_b integer not null default 0,
  created_at timestamptz not null default now()
);

-- 11. Tournament Standings (materialized-like snapshot table kept in sync on match completion)
create table if not exists public.tournament_standings (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  pool_id uuid not null references public.pools(id) on delete cascade,
  team_id uuid not null references public.teams(id) on delete cascade,
  rank integer not null default 1,
  played integer not null default 0,
  wins integer not null default 0,
  losses integer not null default 0,
  match_points integer not null default 0,
  sets_won integer not null default 0,
  sets_lost integer not null default 0,
  set_diff integer not null default 0,
  set_ratio numeric(10, 4) not null default 0,
  points_for integer not null default 0,
  points_against integer not null default 0,
  point_diff integer not null default 0,
  point_ratio numeric(10, 4) not null default 0,
  qualified boolean not null default false,
  updated_at timestamptz not null default now(),
  unique (pool_id, team_id)
);

-- 12. User Roles (admin / scorer / spectator permissions for Supabase Auth)
create table if not exists public.user_roles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'spectator' check (role in ('admin', 'scorer', 'spectator')),
  display_name text,
  created_at timestamptz not null default now()
);

alter table public.user_roles enable row level security;
create policy "Users read own role" on public.user_roles for select to authenticated using (auth.uid() = user_id);

-- -----------------------------------------------------------------------------
-- Optional JSON Document Store (used by the VolleyScore Arena instant state sync adapter
-- when running single-document atomic updates alongside normalized tables).
-- -----------------------------------------------------------------------------
create table if not exists public.app_state_snapshots (
  workspace_key text primary key,
  payload jsonb not null,
  updated_at timestamptz not null default now()
);

-- Indexes
create index if not exists idx_pools_tournament on public.pools(tournament_id);
create index if not exists idx_teams_tournament on public.teams(tournament_id);
create index if not exists idx_matches_tournament on public.matches(tournament_id);
create index if not exists idx_matches_pool on public.matches(pool_id);
create index if not exists idx_matches_status on public.matches(status);
create index if not exists idx_set_scores_match on public.set_scores(match_id);
create index if not exists idx_rotations_match on public.player_rotations(match_id);
create index if not exists idx_timeouts_match on public.timeout_records(match_id);
create index if not exists idx_events_match on public.match_events(match_id);
create index if not exists idx_standings_pool on public.tournament_standings(pool_id);

-- Updated_at trigger helper
create or replace function public.handle_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_tournaments_updated_at on public.tournaments;
create trigger trg_tournaments_updated_at before update on public.tournaments
  for each row execute function public.handle_updated_at();

drop trigger if exists trg_teams_updated_at on public.teams;
create trigger trg_teams_updated_at before update on public.teams
  for each row execute function public.handle_updated_at();

drop trigger if exists trg_matches_updated_at on public.matches;
create trigger trg_matches_updated_at before update on public.matches
  for each row execute function public.handle_updated_at();

-- Row Level Security (RLS)
-- Spectators have read-only public access.
-- Authenticated organizers/scorers have full write access.
alter table public.tournaments enable row level security;
alter table public.pools enable row level security;
alter table public.teams enable row level security;
alter table public.pool_memberships enable row level security;
alter table public.player_rosters enable row level security;
alter table public.matches enable row level security;
alter table public.set_scores enable row level security;
alter table public.player_rotations enable row level security;
alter table public.timeout_records enable row level security;
alter table public.match_events enable row level security;
alter table public.tournament_standings enable row level security;
alter table public.app_state_snapshots enable row level security;

-- Public read policies (for mobile spectator scoreboard without login)
create policy "Public read tournaments" on public.tournaments for select using (true);
create policy "Public read pools" on public.pools for select using (true);
create policy "Public read teams" on public.teams for select using (true);
create policy "Public read pool_memberships" on public.pool_memberships for select using (true);
create policy "Public read player_rosters" on public.player_rosters for select using (true);
create policy "Public read matches" on public.matches for select using (true);
create policy "Public read set_scores" on public.set_scores for select using (true);
create policy "Public read player_rotations" on public.player_rotations for select using (true);
create policy "Public read timeout_records" on public.timeout_records for select using (true);
create policy "Public read match_events" on public.match_events for select using (true);
create policy "Public read tournament_standings" on public.tournament_standings for select using (true);
create policy "Public read app_state_snapshots" on public.app_state_snapshots for select using (true);

-- Authenticated write policies (for production Supabase Auth deployments)
create policy "Auth manage tournaments" on public.tournaments for all to authenticated using (true) with check (true);
create policy "Auth manage pools" on public.pools for all to authenticated using (true) with check (true);
create policy "Auth manage teams" on public.teams for all to authenticated using (true) with check (true);
create policy "Auth manage pool_memberships" on public.pool_memberships for all to authenticated using (true) with check (true);
create policy "Auth manage player_rosters" on public.player_rosters for all to authenticated using (true) with check (true);
create policy "Auth manage matches" on public.matches for all to authenticated using (true) with check (true);
create policy "Auth manage set_scores" on public.set_scores for all to authenticated using (true) with check (true);
create policy "Auth manage player_rotations" on public.player_rotations for all to authenticated using (true) with check (true);
create policy "Auth manage timeout_records" on public.timeout_records for all to authenticated using (true) with check (true);
create policy "Auth manage match_events" on public.match_events for all to authenticated using (true) with check (true);
create policy "Auth manage tournament_standings" on public.tournament_standings for all to authenticated using (true) with check (true);

-- IMPORTANT: For single-URL public demo/internal event setups WITHOUT Supabase Auth,
-- uncomment ONLY if you accept anonymous writes to app_state_snapshots:
-- create policy "Anon write app_state_snapshots" on public.app_state_snapshots for all to anon using (true) with check (true);
create policy "Auth manage app_state_snapshots" on public.app_state_snapshots for all to authenticated using (true) with check (true);

-- Enable Realtime replication for instant spectator scoreboard updates
do $$
begin
  alter publication supabase_realtime add table public.matches;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.set_scores;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.player_rotations;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.timeout_records;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.tournament_standings;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.app_state_snapshots;
exception when duplicate_object then null;
end $$;
