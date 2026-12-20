-- Changes made through the Claude connector (api/mcp.js), one row per save:
-- who, what, and the values it replaced, so there's always a trail and an
-- easy way back. Written with the person's own session; admins read all,
-- everyone else their own.

create table if not exists assistant_changes (
  id uuid primary key default gen_random_uuid(),
  actor_email text not null,
  actor_name text,
  action text not null,
  target_table text not null,
  target_id text,
  fields jsonb not null default '{}'::jsonb,
  before jsonb,
  created_at timestamptz not null default now()
);

create index if not exists assistant_changes_created_idx on assistant_changes (created_at desc);

alter table assistant_changes enable row level security;

drop policy if exists "Log own changes" on assistant_changes;
create policy "Log own changes" on assistant_changes for insert to authenticated
  with check (lower(actor_email) = public.current_email());

drop policy if exists "Read own changes or admin" on assistant_changes;
create policy "Read own changes or admin" on assistant_changes for select to authenticated
  using (lower(actor_email) = public.current_email() or public.is_admin());
