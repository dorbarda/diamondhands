-- DiamondHands Initial Schema
-- Viral global 1v1 stock & crypto picking duel game

create extension if not exists pgcrypto;

-- 1. Players (zero-friction anonymous guest profiles, optionally linkable to auth.users later)
create table if not exists public.players (
  id uuid primary key default gen_random_uuid(),
  guest_token_hash text unique not null,
  auth_user_id uuid unique references auth.users(id) on delete set null,
  handle text not null,
  country_code text not null default 'US',
  points integer not null default 0,
  elo integer not null default 1000,
  wins integer not null default 0,
  losses integer not null default 0,
  draws integer not null default 0,
  current_streak integer not null default 0,
  best_streak integer not null default 0,
  favorite_symbol text,
  is_bot boolean not null default false,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);

create index if not exists idx_players_points on public.players (points desc, elo desc) where not is_bot;
create index if not exists idx_players_streak on public.players (current_streak desc, points desc) where not is_bot;
create index if not exists idx_players_last_seen on public.players (last_seen_at desc);

-- 2. Matchmaking Queue (atomic pairing for live 30s/1m duels)
create table if not exists public.matchmaking_queue (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.players(id) on delete cascade,
  timeframe text not null check (timeframe in ('30s', '1m', '1h', '1d')),
  market_mode text not null check (market_mode in ('auto', 'stocks', 'crypto', 'replay')),
  status text not null default 'waiting' check (status in ('waiting', 'matched', 'cancelled')),
  duel_id uuid,
  created_at timestamptz not null default now(),
  heartbeat_at timestamptz not null default now()
);

create index if not exists idx_mm_queue_waiting
  on public.matchmaking_queue (timeframe, market_mode, created_at asc)
  where status = 'waiting';

-- 3. Duels (live 30s/1m, async 1h/1d, and private /d/[code] challenges)
create table if not exists public.duels (
  id uuid primary key default gen_random_uuid(),
  invite_code text unique,
  timeframe text not null check (timeframe in ('30s', '1m', '1h', '1d')),
  market_mode text not null check (market_mode in ('auto', 'stocks', 'crypto', 'replay')),
  price_source text not null check (price_source in ('live_crypto', 'live_stocks', 'replay')),
  replay_tape_id text,
  replay_seed integer,
  status text not null default 'picking'
    check (status in ('waiting_invite', 'waiting_async', 'picking', 'clash', 'live', 'settled', 'cancelled')),
  player1_id uuid not null references public.players(id) on delete cascade,
  player2_id uuid references public.players(id) on delete cascade,
  p1_symbol text,
  p1_direction text check (p1_direction in ('up', 'down')),
  p1_entry_price numeric(18, 8),
  p1_exit_price numeric(18, 8),
  p1_return_pct numeric(12, 6),
  p1_locked_at timestamptz,
  p2_symbol text,
  p2_direction text check (p2_direction in ('up', 'down')),
  p2_entry_price numeric(18, 8),
  p2_exit_price numeric(18, 8),
  p2_return_pct numeric(12, 6),
  p2_locked_at timestamptz,
  p2_is_ghost boolean not null default false,
  p2_is_bot boolean not null default false,
  winner_id uuid references public.players(id) on delete set null,
  points_delta integer not null default 1,
  elo_delta integer not null default 0,
  pick_deadline_at timestamptz,
  started_at timestamptz,
  ends_at timestamptz,
  settled_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_duels_status on public.duels (status, created_at desc);
create index if not exists idx_duels_p1 on public.duels (player1_id, created_at desc);
create index if not exists idx_duels_p2 on public.duels (player2_id, created_at desc);
create index if not exists idx_duels_invite on public.duels (invite_code) where invite_code is not null;

-- 4. Trader Passport (country flags unlocked by beating players from that country)
create table if not exists public.passport_stamps (
  player_id uuid not null references public.players(id) on delete cascade,
  country_code text not null,
  wins_against integer not null default 1,
  first_unlocked_at timestamptz not null default now(),
  primary key (player_id, country_code)
);

-- 5. Player Achievements
create table if not exists public.player_achievements (
  player_id uuid not null references public.players(id) on delete cascade,
  achievement_code text not null,
  unlocked_at timestamptz not null default now(),
  primary key (player_id, achievement_code)
);

-- Enable Row Level Security (writes are server-authoritative via service_role API routes)
alter table public.players enable row level security;
alter table public.matchmaking_queue enable row level security;
alter table public.duels enable row level security;
alter table public.passport_stamps enable row level security;
alter table public.player_achievements enable row level security;

create policy "Public read leaderboard profiles"
  on public.players for select
  using (true);

create policy "Public read settled duels"
  on public.duels for select
  using (status = 'settled');

create policy "Public read passport stamps"
  on public.passport_stamps for select
  using (true);

create policy "Public read achievements"
  on public.player_achievements for select
  using (true);

-- Atomic Matchmaking RPC using FOR UPDATE SKIP LOCKED
create or replace function public.join_matchmaking_queue(
  p_player_id uuid,
  p_timeframe text,
  p_market_mode text,
  p_price_source text,
  p_replay_tape_id text default null,
  p_replay_seed integer default null
)
returns table (
  matched boolean,
  queue_id uuid,
  duel_id uuid
)
language plpgsql
security definer
as $$
declare
  v_waiting public.matchmaking_queue%rowtype;
  v_new_duel_id uuid;
  v_new_queue_id uuid;
  v_points integer;
begin
  v_points := case p_timeframe
    when '1h' then 2
    when '1d' then 3
    else 1
  end;

  -- Cancel any stale waiting tickets for this player
  update public.matchmaking_queue
  set status = 'cancelled'
  where player_id = p_player_id and status = 'waiting';

  -- Try to claim an active waiting opponent atomically
  select * into v_waiting
  from public.matchmaking_queue
  where status = 'waiting'
    and timeframe = p_timeframe
    and market_mode = p_market_mode
    and player_id <> p_player_id
    and heartbeat_at > now() - interval '12 seconds'
  order by created_at asc
  for update skip locked
  limit 1;

  if found then
    insert into public.duels (
      timeframe,
      market_mode,
      price_source,
      replay_tape_id,
      replay_seed,
      status,
      player1_id,
      player2_id,
      points_delta,
      pick_deadline_at
    )
    values (
      p_timeframe,
      p_market_mode,
      p_price_source,
      p_replay_tape_id,
      p_replay_seed,
      'picking',
      v_waiting.player_id,
      p_player_id,
      v_points,
      now() + interval '12 seconds'
    )
    returning id into v_new_duel_id;

    update public.matchmaking_queue
    set status = 'matched', duel_id = v_new_duel_id
    where id = v_waiting.id;

    return query select true, v_waiting.id, v_new_duel_id;
  else
    insert into public.matchmaking_queue (player_id, timeframe, market_mode)
    values (p_player_id, p_timeframe, p_market_mode)
    returning id into v_new_queue_id;

    return query select false, v_new_queue_id, null::uuid;
  end if;
end;
$$;

-- Enable Supabase Realtime publications for live updates
alter publication supabase_realtime add table public.duels;
alter publication supabase_realtime add table public.matchmaking_queue;
