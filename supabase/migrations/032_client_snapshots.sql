-- Client snapshot links (December 2026).
--
-- A snapshot is one page a client opens from a link with no login: their
-- goal, retainer, the journey so far, each service's plan and latest
-- results, and what's next (src/lib/clientSnapshot.js). The team makes it
-- from the client's Snapshot screen, which saves the page as it is that day
-- in `data`, so the link never changes under the client. Turning a link off
-- sets revoked_at; the link then shows nothing.
--
-- The team reads and writes through the app (feature `snapshot`). The public
-- link reads through api/snapshot.js with the service key, by token only,
-- so nobody can list snapshots or read one without its token.

create table if not exists client_snapshots (
  id uuid primary key default gen_random_uuid(),
  token text not null unique,
  client_id uuid not null references clients(id) on delete cascade,
  data jsonb not null,
  created_by text,
  created_at timestamptz not null default now(),
  revoked_at timestamptz,
  last_opened_at timestamptz,
  open_count integer not null default 0
);

create index if not exists client_snapshots_client on client_snapshots (client_id, created_at desc);

alter table client_snapshots enable row level security;
drop policy if exists "Team with snapshot use snapshots" on client_snapshots;
create policy "Team with snapshot use snapshots" on client_snapshots for all to authenticated
  using (public.has_feature('snapshot')) with check (public.has_feature('snapshot'));
