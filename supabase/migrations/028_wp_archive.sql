-- A copy of every table of the WordPress build (distlapp.distl.dev, DB_VERSION
-- 11) as it was on 19 Dec 2026, before its data moved into these tables.
-- Kept so nothing depends on the WordPress site still existing. No policies:
-- only the service key reads it.

create table if not exists wp_archive (
  table_name text primary key,
  rows jsonb not null,
  row_count int not null,
  exported_at timestamptz not null default now()
);
comment on table wp_archive is 'Every table of the WordPress build (distlapp.distl.dev, DB_VERSION 11) as it was on 19 Dec 2026, before the move to Supabase. Read only; no app uses it.';
alter table wp_archive enable row level security;
