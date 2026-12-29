-- Juego de Bolsa. Run once in the Supabase SQL editor of this project.
--
-- RLS is enabled with no policies on every table, so the anon key has no access.
-- The app reaches these tables only from API routes, with the service role key.

create table advisors (
  id bigint generated always as identity primary key,
  name text not null unique check (length(trim(name)) > 0),
  created_at timestamptz not null default now()
);

create table players (
  id bigint generated always as identity primary key,
  advisor_id bigint not null references advisors (id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  created_at timestamptz not null default now()
);

create index players_advisor_idx on players (advisor_id);

create table rounds (
  number smallint primary key check (number between 1 and 5),
  status text not null default 'pending' check (status in ('pending', 'open', 'closed')),
  opened_at timestamptz,
  closed_at timestamptz
);

insert into rounds (number) select generate_series(1, 5);

create table news (
  id bigint generated always as identity primary key,
  round_number smallint not null references rounds (number),
  ticker text not null check (ticker = upper(trim(ticker)) and length(ticker) between 1 and 10),
  company text not null check (length(trim(company)) > 0),
  title text not null check (length(trim(title)) > 0),
  body text not null default '',
  created_at timestamptz not null default now()
);

create index news_round_idx on news (round_number);

-- Percentage each asset moved when the admin closed a round. SH is not stored: it mirrors SPY.
create table price_moves (
  round_number smallint not null references rounds (number),
  ticker text not null,
  pct numeric(9, 4) not null check (pct > -100),
  primary key (round_number, ticker)
);

-- One decision per person, round and asset.
create table decisions (
  id bigint generated always as identity primary key,
  player_id bigint not null references players (id) on delete cascade,
  round_number smallint not null references rounds (number),
  ticker text not null,
  action text not null check (action in ('buy', 'sell', 'hold', 'none')),
  amount numeric(14, 2) check (amount > 0),
  created_at timestamptz not null default now(),
  unique (player_id, round_number, ticker)
);

alter table advisors enable row level security;
alter table players enable row level security;
alter table rounds enable row level security;
alter table news enable row level security;
alter table price_moves enable row level security;
alter table decisions enable row level security;
