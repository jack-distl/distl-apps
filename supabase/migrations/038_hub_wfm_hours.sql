-- Client hub: hours left in a client's support block, from WorkflowMax
-- (December 2026).
--
-- A daily sync (api/wfm.js, Vercel cron) reads every open block job from
-- WorkflowMax and keeps one row per block here. The hub shows a client the
-- hours left across their blocks and a Top up email to help@. Plan and why:
-- https://claude.ai/artifact/QE9k5pRDGN9AxHLX3jz4vu
--
-- WorkflowMax has no read-only scope, so its tokens are the most sensitive
-- thing in this database. wfm_connection has row security on and no
-- policies: only the service key (the API) reads it, never a login. The
-- refresh token is also encrypted by the API with a key that lives on Vercel
-- (WFM_TOKEN_KEY), so a copy of the database alone doesn't give it away.

-- The one WorkflowMax connection (a single row)
create table if not exists wfm_connection (
  id smallint primary key default 1 check (id = 1),
  account_id text not null,
  access_token text not null,            -- encrypted (api/wfm.js)
  refresh_token text not null,           -- encrypted (api/wfm.js)
  access_expires_at timestamptz not null,
  connected_by text,
  connected_at timestamptz not null default now(),
  needs_reconnect boolean not null default false,
  lock_until timestamptz,
  last_sync_at timestamptz,
  last_sync_ok boolean,
  last_sync_error text,
  last_sync_blocks integer
);
alter table wfm_connection enable row level security;
revoke all on wfm_connection from anon, authenticated;

-- One row per open block job, replaced by each sync. Only the API reads it.
create table if not exists wfm_blocks (
  job_uuid text primary key,
  job_number text,
  name text not null,
  client_uuid text not null,
  client_name text,
  block_minutes integer not null default 0,
  used_minutes integer not null default 0,
  synced_at timestamptz not null default now()
);
create index if not exists wfm_blocks_client on wfm_blocks (client_uuid);
alter table wfm_blocks enable row level security;
revoke all on wfm_blocks from anon, authenticated;

-- Which WorkflowMax client a hub client is. Written only through the API
-- (admins, op=wfm-link), read by the team like the rest of hub_clients.
alter table hub_clients add column if not exists wfm_client_uuid text;
alter table hub_clients add column if not exists wfm_client_name text;
create unique index if not exists hub_clients_wfm on hub_clients (wfm_client_uuid) where wfm_client_uuid is not null;

-- Only one token refresh at a time: WorkflowMax hands back a new refresh
-- token on every refresh and the old one stops working, so two at once
-- would lock us out. True if this caller got the lock.
create or replace function public.wfm_take_lock(seconds integer default 60)
returns boolean
language sql
security definer
set search_path = public
as $$
  with got as (
    update wfm_connection
       set lock_until = now() + make_interval(secs => greatest(5, least(seconds, 300)))
     where id = 1 and (lock_until is null or lock_until < now())
    returning 1
  )
  select exists (select 1 from got)
$$;
revoke all on function public.wfm_take_lock(integer) from public, anon, authenticated;
grant execute on function public.wfm_take_lock(integer) to service_role;
