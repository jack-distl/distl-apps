-- Client hub, step one (December 2026).
--
-- A client login at /hub: their requests, read from their Monday board, and
-- a form that adds a new request to it. Client logins live in a separate
-- Supabase project (the hub project), never in this one: here any signed in
-- person reads every table (migration 033), so a client signed in here would
-- see every other client. This project only keeps which client a hub login
-- belongs to and which Monday board is theirs.
--
-- The team sets it up on /clients/:client/hub (feature `client_hub`). The hub
-- itself reads through api/hub.js with the service key, by the hub login's
-- email only, so a client never touches these tables directly.

create table if not exists hub_clients (
  client_id uuid primary key references clients(id) on delete cascade,
  monday_board_id text,
  monday_board_name text,
  monday_group_id text,
  monday_group_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists hub_logins (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients(id) on delete cascade,
  email text not null,
  name text,
  invited_by text,
  invited_at timestamptz not null default now(),
  disabled_at timestamptz,
  last_sign_in_at timestamptz,
  sign_in_count integer not null default 0
);

-- One client per email: the hub works out the client from the login alone
create unique index if not exists hub_logins_email on hub_logins (lower(email));
create index if not exists hub_logins_client on hub_logins (client_id);

alter table hub_clients enable row level security;
alter table hub_logins enable row level security;

drop policy if exists "Team with client hub use hub clients" on hub_clients;
create policy "Team with client hub use hub clients" on hub_clients for all to authenticated
  using (public.has_feature('client_hub')) with check (public.has_feature('client_hub'));

drop policy if exists "Team with client hub use hub logins" on hub_logins;
create policy "Team with client hub use hub logins" on hub_logins for all to authenticated
  using (public.has_feature('client_hub')) with check (public.has_feature('client_hub'));

-- A beta feature: off for Everyone until Jack switches it on (see 033)
insert into platform_features (key, everyone) values ('client_hub', false)
on conflict (key) do nothing;
