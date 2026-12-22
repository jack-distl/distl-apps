-- Customer journey (December 2026): who a client is talking to, what they say
-- to them at each stage, and what carries it. Beta feature customer_journey.
--
-- journey_audiences: one row per audience. `stages` is keyed by the shared
--   stage list (planner.funnel_stages: awareness, consideration, conversion,
--   retention), each { thinking, hold_back, signal, next_step }.
-- journey_messages: any number of messages per audience and stage.
--   `element_ids` are the Blueprint items carrying it, `places` anything
--   outside the app (one per line). Plan items link the other way round, in
--   service_plan_items.detail.messages, so the link rolls forward with a plan.

create table if not exists public.journey_audiences (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  name text not null default '',
  who text not null default '',
  moments text not null default '',
  stages jsonb not null default '{}'::jsonb,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists journey_audiences_client_idx on public.journey_audiences (client_id, sort_order);

create table if not exists public.journey_messages (
  id uuid primary key default gen_random_uuid(),
  audience_id uuid not null references public.journey_audiences(id) on delete cascade,
  stage text not null,
  message text not null default '',
  proof text not null default '',
  places text not null default '',
  element_ids uuid[] not null default '{}',
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists journey_messages_audience_idx on public.journey_messages (audience_id, stage, sort_order);

insert into public.platform_features (key, everyone) values ('customer_journey', false) on conflict (key) do nothing;

do $$
declare t text;
begin
  foreach t in array array['journey_audiences', 'journey_messages'] loop
    execute format('drop trigger if exists set_updated_at on public.%I', t);
    execute format('create trigger set_updated_at before update on public.%I for each row execute function public.update_updated_at()', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "Team reads" on public.%I', t);
    execute format('drop policy if exists "Switch on adds" on public.%I', t);
    execute format('drop policy if exists "Switch on changes" on public.%I', t);
    execute format('drop policy if exists "Switch on deletes" on public.%I', t);
    execute format('create policy "Team reads" on public.%I for select to authenticated using (true)', t);
    execute format('create policy "Switch on adds" on public.%I for insert to authenticated with check (public.has_feature(''customer_journey''))', t);
    execute format('create policy "Switch on changes" on public.%I for update to authenticated using (public.has_feature(''customer_journey'')) with check (public.has_feature(''customer_journey''))', t);
    execute format('create policy "Switch on deletes" on public.%I for delete to authenticated using (public.has_feature(''customer_journey''))', t);
  end loop;
end $$;
