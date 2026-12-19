-- Everything the WordPress build (distl-app-wp) had that this app did not:
-- client stages and the Example flag, the Blueprint, the service plans
-- (Google Ads, Paid social, Organic social, Email), Settings, and a storage
-- bucket for uploaded files. Mirrors Distl_Platform_Schema::tables() at its
-- DB_VERSION 11, in Postgres types: json is jsonb, the enums the PHP checked
-- are left to the app (several come from editable Settings lists), and
-- actor_id is text so old WordPress user ids and Supabase user ids both fit.
--
-- The old bp_* tables (an earlier Blueprint design, never used, empty) go.
-- Depends on: 001_core_tables.sql, 025_team_access.sql

-- ── clients ─────────────────────────────────────────────────────────────
-- stage is prospect | active | past; is_active follows it.
alter table clients add column if not exists stage text not null default 'active';
alter table clients add column if not exists is_example boolean not null default false;
update clients set stage = case when is_active then 'active' else 'past' end where stage is null or stage = '';

-- ── the old Blueprint draft ────────────────────────────────────────────
drop table if exists bp_template_elements, bp_client_elements, bp_checkpoints, bp_blueprints,
  bp_library_elements, bp_industry_templates, bp_domains cascade;

-- ── service plans ──────────────────────────────────────────────────────
create table if not exists service_plans (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients(id) on delete cascade,
  service text not null,
  start_month int not null check (start_month between 1 and 12),
  start_year int not null,
  end_month int not null check (end_month between 1 and 12),
  end_year int not null,
  tier int check (tier between 1 and 3),
  goal text not null default '',
  strategy text not null default '',
  summary text not null default '',
  result text not null default 'pending',
  retainer int,
  media_spend int,
  settings jsonb not null default '{}'::jsonb,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_service_plans_client on service_plans(client_id, service);

create table if not exists service_plan_items (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references service_plans(id) on delete cascade,
  kind text not null,
  title text not null default '',
  description text not null default '',
  detail jsonb not null default '{}'::jsonb,
  status text not null default 'planned',
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists idx_service_plan_items_plan on service_plan_items(plan_id);

create table if not exists service_plan_metrics (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references service_plans(id) on delete cascade,
  label text not null default '',
  unit text not null default 'number',
  target numeric(14,2),
  actual numeric(14,2),
  lower_is_better boolean not null default false,
  is_primary boolean not null default false,
  note text not null default '',
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists idx_service_plan_metrics_plan on service_plan_metrics(plan_id);

create table if not exists service_plan_log (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references service_plans(id) on delete cascade,
  kind text not null,
  body text not null default '',
  is_client boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists idx_service_plan_log_plan on service_plan_log(plan_id);

create table if not exists service_plan_attachments (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references service_plans(id) on delete cascade,
  kind text not null default 'file',
  title text not null default '',
  url text not null,
  thumb_url text,
  media_id int,
  storage_path text,
  mime text,
  size int,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists idx_service_plan_attachments_plan on service_plan_attachments(plan_id);

-- ── Blueprint ──────────────────────────────────────────────────────────
create table if not exists blueprint_library (
  id uuid primary key default gen_random_uuid(),
  domain text not null,
  kind text not null default 'project',
  service text,
  title text not null default '',
  what text not null default '',
  why text not null default '',
  includes text not null default '',
  impact text not null default 'medium',
  effort text not null default 'medium',
  tags jsonb not null default '[]'::jsonb,
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_blueprint_library_domain on blueprint_library(domain);

create table if not exists blueprint_templates (
  id uuid primary key default gen_random_uuid(),
  name text not null default '',
  description text not null default '',
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists blueprint_template_elements (
  id uuid primary key default gen_random_uuid(),
  template_id uuid not null references blueprint_templates(id) on delete cascade,
  library_id uuid not null references blueprint_library(id) on delete cascade,
  default_status text not null default 'grey',
  default_next_up boolean not null default false,
  sort_order int not null default 0,
  unique (template_id, library_id)
);

create table if not exists blueprints (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null unique references clients(id) on delete cascade,
  template_id uuid references blueprint_templates(id) on delete set null,
  goal text not null default '',
  summary text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists blueprint_elements (
  id uuid primary key default gen_random_uuid(),
  blueprint_id uuid not null references blueprints(id) on delete cascade,
  library_id uuid references blueprint_library(id) on delete set null,
  domain text not null,
  kind text not null default 'project',
  service text,
  title text not null default '',
  what text not null default '',
  why text not null default '',
  includes text not null default '',
  status text not null default 'grey',
  next_up boolean not null default false,
  impact text not null default 'medium',
  effort text not null default 'medium',
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_blueprint_elements_bp on blueprint_elements(blueprint_id, domain);

create table if not exists blueprint_attachments (
  id uuid primary key default gen_random_uuid(),
  element_id uuid not null references blueprint_elements(id) on delete cascade,
  kind text not null default 'link',
  title text not null default '',
  url text not null,
  thumb_url text,
  media_id int,
  storage_path text,
  mime text,
  size int,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists idx_blueprint_attachments_element on blueprint_attachments(element_id);

create table if not exists blueprint_log (
  id uuid primary key default gen_random_uuid(),
  blueprint_id uuid not null references blueprints(id) on delete cascade,
  element_id uuid references blueprint_elements(id) on delete set null,
  element_title text,
  domain text,
  kind text not null,
  from_value text,
  to_value text,
  note text,
  actor_id text,
  actor_name text,
  created_at timestamptz not null default now()
);
create index if not exists idx_blueprint_log_bp on blueprint_log(blueprint_id, created_at);

create table if not exists blueprint_snapshots (
  id uuid primary key default gen_random_uuid(),
  blueprint_id uuid not null references blueprints(id) on delete cascade,
  label text not null default '',
  element_count int not null default 0,
  snapshot jsonb not null default '{}'::jsonb,
  actor_id text,
  actor_name text,
  created_at timestamptz not null default now()
);
create index if not exists idx_blueprint_snapshots_bp on blueprint_snapshots(blueprint_id);

create table if not exists blueprint_notes (
  id uuid primary key default gen_random_uuid(),
  blueprint_id uuid not null references blueprints(id) on delete cascade,
  body text not null default '',
  actor_id text,
  actor_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_blueprint_notes_bp on blueprint_notes(blueprint_id, created_at);

-- ── Settings: the editable lists and wording ───────────────────────────
create table if not exists platform_settings (
  id uuid primary key default gen_random_uuid(),
  setting_key text not null unique,
  value jsonb not null default '{}'::jsonb,
  actor_id text,
  actor_name text,
  updated_at timestamptz not null default now()
);

-- ── updated_at, as the other tables do ─────────────────────────────────
do $$
declare t text;
begin
  foreach t in array array['service_plans','blueprint_library','blueprints','blueprint_elements','blueprint_notes','platform_settings'] loop
    execute format('drop trigger if exists set_updated_at on %I', t);
    execute format('create trigger set_updated_at before update on %I for each row execute function update_updated_at()', t);
  end loop;
end $$;

-- ── access: signed-in team; Settings written by admins only ────────────
do $$
declare t text;
begin
  foreach t in array array['service_plans','service_plan_items','service_plan_metrics','service_plan_log','service_plan_attachments',
    'blueprint_library','blueprint_templates','blueprint_template_elements','blueprints','blueprint_elements',
    'blueprint_attachments','blueprint_log','blueprint_snapshots','blueprint_notes'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists "Authenticated full access" on %I', t);
    execute format('create policy "Authenticated full access" on %I for all to authenticated using (true) with check (true)', t);
  end loop;
end $$;

alter table platform_settings enable row level security;
drop policy if exists "Signed in can read settings" on platform_settings;
drop policy if exists "Admins write settings" on platform_settings;
create policy "Signed in can read settings" on platform_settings for select to authenticated using (true);
create policy "Admins write settings" on platform_settings for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- ── uploaded files (Blueprint and plan attachments) ────────────────────
-- Public to read, like the WordPress uploads folder they came from, so an
-- image shows in a report or print without a signed link; only the signed-in
-- team can add or remove.
insert into storage.buckets (id, name, public) values ('attachments', 'attachments', true)
on conflict (id) do nothing;
drop policy if exists "Team uploads attachments" on storage.objects;
drop policy if exists "Team removes attachments" on storage.objects;
create policy "Team uploads attachments" on storage.objects for insert to authenticated
  with check (bucket_id = 'attachments');
create policy "Team removes attachments" on storage.objects for delete to authenticated
  using (bucket_id = 'attachments');
