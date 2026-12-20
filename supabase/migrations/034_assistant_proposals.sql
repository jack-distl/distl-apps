-- Proposals the Claude connector holds while the person decides (api/_lib/mcp/changes.js).
-- A sitemap import can be a thousand rows: rather than pack them into the
-- change code, propose_change keeps them here and the signed code carries
-- the row's id and a hash of its fields, so apply_change doesn't need the
-- rows again and can't be fed different ones. Each person reads and clears
-- only their own; a proposal is good for two hours (the change code says
-- so), and the connector clears a person's expired ones as they go.

create table if not exists assistant_proposals (
  id uuid primary key default gen_random_uuid(),
  actor_email text not null,
  fields jsonb not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);

create index if not exists assistant_proposals_expires_idx on assistant_proposals (expires_at);

alter table assistant_proposals enable row level security;

drop policy if exists "Hold own proposals" on assistant_proposals;
create policy "Hold own proposals" on assistant_proposals for insert to authenticated
  with check (lower(actor_email) = public.current_email());

drop policy if exists "Read own proposals" on assistant_proposals;
create policy "Read own proposals" on assistant_proposals for select to authenticated
  using (lower(actor_email) = public.current_email());

drop policy if exists "Clear own proposals" on assistant_proposals;
create policy "Clear own proposals" on assistant_proposals for delete to authenticated
  using (lower(actor_email) = public.current_email());
