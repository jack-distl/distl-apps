-- Retainers and processes, and onboarding checklists (December 2026).
--
-- process_pages: an admin's edit of a shipped process page
-- (src/lib/processLibrary.js), saved whole by its key and laid over the
-- shipped text. No row means the page shows as shipped; deleting the row is
-- Reset. Everyone signed in reads; admins write.
--
-- client_checklists: one onboarding checklist for a client (a new client,
-- or a service added). The steps are copied in when it starts (groups), so
-- later edits to a page never change one under way; ticks are
-- { item id: { by, at } }. Locked to the onboarding feature like any beta
-- app's tables.

create table if not exists process_pages (
  key text primary key,
  title text,
  sections jsonb not null default '[]'::jsonb,
  updated_by_name text,
  updated_at timestamptz not null default now()
);

alter table process_pages enable row level security;
drop policy if exists "Signed in read process pages" on process_pages;
create policy "Signed in read process pages" on process_pages for select to authenticated using (true);
drop policy if exists "Admins write process pages" on process_pages;
create policy "Admins write process pages" on process_pages for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create table if not exists client_checklists (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients(id) on delete cascade,
  kind text not null check (kind in ('onboarding', 'service')),
  services text[] not null default '{}',
  groups jsonb not null default '[]'::jsonb,
  ticks jsonb not null default '{}'::jsonb,
  started_by text,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists client_checklists_client on client_checklists (client_id);

alter table client_checklists enable row level security;
drop policy if exists "Team with onboarding use checklists" on client_checklists;
create policy "Team with onboarding use checklists" on client_checklists for all to authenticated
  using (public.has_feature('onboarding')) with check (public.has_feature('onboarding'));
