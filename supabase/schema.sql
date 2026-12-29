-- Juego de Bolsa. Run in the Supabase SQL editor of this project. Safe to run again: it skips what already exists.
--
-- RLS is enabled with no policies on every table, so the anon key has no access.
-- The app reaches these tables only from API routes, with the service role key.

create table if not exists advisors (
  id bigint generated always as identity primary key,
  name text not null unique check (length(trim(name)) > 0),
  created_at timestamptz not null default now()
);

create table if not exists players (
  id bigint generated always as identity primary key,
  advisor_id bigint not null references advisors (id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  created_at timestamptz not null default now()
);

create index if not exists players_advisor_idx on players (advisor_id);

create table if not exists rounds (
  number smallint primary key check (number between 1 and 5),
  status text not null default 'pending' check (status in ('pending', 'open', 'closed')),
  opened_at timestamptz,
  closed_at timestamptz
);

insert into rounds (number) select generate_series(1, 5) on conflict (number) do nothing;

create table if not exists news (
  id bigint generated always as identity primary key,
  round_number smallint not null references rounds (number),
  ticker text not null check (ticker = upper(trim(ticker)) and length(ticker) between 1 and 10),
  company text not null check (length(trim(company)) > 0),
  title text not null check (length(trim(title)) > 0),
  body text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists news_round_idx on news (round_number);

-- Percentage each asset moved when the admin closed a round. SH is not stored: it mirrors SPY.
create table if not exists price_moves (
  round_number smallint not null references rounds (number),
  ticker text not null,
  pct numeric(9, 4) not null check (pct > -100),
  primary key (round_number, ticker)
);

-- One decision per person, round and asset.
create table if not exists decisions (
  id bigint generated always as identity primary key,
  player_id bigint not null references players (id) on delete cascade,
  round_number smallint not null references rounds (number),
  ticker text not null,
  action text not null check (action in ('buy', 'sell', 'hold', 'none')),
  amount numeric(14, 2) check (amount > 0),
  created_at timestamptz not null default now(),
  unique (player_id, round_number, ticker)
);

-- Purchase price of each asset, set by the admin. Game price in dollars = start_price x the admin's
-- % moves of each closed round. Returns are % based, so the price only changes the dollars shown.
create table if not exists asset_prices (
  ticker text primary key,
  name text not null,
  start_price numeric(14, 4) not null check (start_price > 0),
  currency text,
  fetched_at timestamptz not null default now()
);

alter table advisors enable row level security;
alter table players enable row level security;
alter table rounds enable row level security;
alter table news enable row level security;
alter table price_moves enable row level security;
alter table decisions enable row level security;
alter table asset_prices enable row level security;

-- Newer Supabase projects do not grant the API roles access to new tables. Only the service role
-- (server-side API routes) gets access; anon and authenticated get none.
grant usage on schema public to service_role;
grant select, insert, update, delete on table advisors, players, rounds, news, price_moves, decisions, asset_prices to service_role;
grant usage, select on all sequences in schema public to service_role;
