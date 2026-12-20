-- Security tighten-up (December 2026 audit).
--
-- 1. has_feature() and the app now agree on beta features. The app treats a
--    beta feature with no platform_features row as off for Everyone, but
--    has_feature() fell back to on. Every beta feature gets its Everyone row
--    (off where there isn't one yet), so a switch that hides a screen also
--    locks its data. A new beta feature needs the same row in its migration.
--
-- 2. Team access switches now hold in the database for changes. Every signed
--    in person can still read (the Overview, Results, Pip and snapshots read
--    across tools), but adding, changing and deleting follows the switch of
--    the screen that owns the table:
--      SEO plan tables ........ seo_plan
--      templates, task library  seo_plan or objective_templates
--      sitemap tables ......... sitemap
--      objective page links ... seo_plan or sitemap
--      plans and their rows ... plan_<service> of that plan
--      Blueprint notes, snapshots, attachments ... blueprint
--      Blueprint library and starting points ..... blueprint_library
--    blueprints, blueprint_elements and blueprint_log stay open to the team:
--    adding a client or a service puts it on the Blueprint (lib/addService.js)
--    whoever does it.
--
-- 3. Only admins can delete a client (it takes every plan, sitemap and
--    Blueprint with it). The leftover admin policies on clients and
--    client_retainers did nothing beside the open ones, so they go.
--
-- 4. Tidy-ups from the Supabase security advisor: drop the WordPress-era
--    bp_get_public_board (anyone could call it; its tables are gone), stop
--    signed-out callers running the helper functions, pin search_path.

-- ─── 1. Beta features off for Everyone unless already set ───────────────
insert into platform_features (key, everyone)
select k, false
from unnest(array[
  'blueprint', 'blueprint_library', 'results', 'settings', 'processes', 'onboarding', 'snapshot', 'example_client',
  'plan_google_ads', 'plan_paid_social', 'plan_organic_social', 'plan_email',
  'assistant', 'sprinkles', 'claude_connector', 'karts'
]) as k
on conflict (key) do nothing;

-- ─── 2. Read for the team, write by switch ──────────────────────────────
do $$
declare
  rule record;
  pol record;
begin
  for rule in
    select * from (values
      ('okr_periods', $q$public.has_feature('seo_plan')$q$),
      ('okr_objectives', $q$public.has_feature('seo_plan')$q$),
      ('okr_key_results', $q$public.has_feature('seo_plan')$q$),
      ('okr_future_objectives', $q$public.has_feature('seo_plan')$q$),
      ('okr_future_key_results', $q$public.has_feature('seo_plan')$q$),
      ('objective_templates', $q$(public.has_feature('seo_plan') or public.has_feature('objective_templates'))$q$),
      ('objective_template_tasks', $q$(public.has_feature('seo_plan') or public.has_feature('objective_templates'))$q$),
      ('task_library', $q$(public.has_feature('seo_plan') or public.has_feature('objective_templates'))$q$),
      ('okr_objective_pages', $q$(public.has_feature('seo_plan') or public.has_feature('sitemap'))$q$),
      ('sitemaps', $q$public.has_feature('sitemap')$q$),
      ('sitemap_pages', $q$public.has_feature('sitemap')$q$),
      ('sitemap_keywords', $q$public.has_feature('sitemap')$q$),
      ('sitemap_page_templates', $q$public.has_feature('sitemap')$q$),
      ('sitemap_page_copy', $q$public.has_feature('sitemap')$q$),
      ('sitemap_versions', $q$public.has_feature('sitemap')$q$),
      ('sitemap_version_uploads', $q$public.has_feature('sitemap')$q$),
      ('sitemap_version_page_metrics', $q$public.has_feature('sitemap')$q$),
      ('sitemap_version_keyword_positions', $q$public.has_feature('sitemap')$q$),
      ('sitemap_version_queries', $q$public.has_feature('sitemap')$q$),
      ('service_plans', $q$public.has_feature('plan_' || service)$q$),
      ('service_plan_items', $q$exists (select 1 from service_plans p where p.id = plan_id and public.has_feature('plan_' || p.service))$q$),
      ('service_plan_metrics', $q$exists (select 1 from service_plans p where p.id = plan_id and public.has_feature('plan_' || p.service))$q$),
      ('service_plan_log', $q$exists (select 1 from service_plans p where p.id = plan_id and public.has_feature('plan_' || p.service))$q$),
      ('service_plan_attachments', $q$exists (select 1 from service_plans p where p.id = plan_id and public.has_feature('plan_' || p.service))$q$),
      ('blueprint_notes', $q$public.has_feature('blueprint')$q$),
      ('blueprint_snapshots', $q$public.has_feature('blueprint')$q$),
      ('blueprint_attachments', $q$public.has_feature('blueprint')$q$),
      ('blueprint_library', $q$public.has_feature('blueprint_library')$q$),
      ('blueprint_templates', $q$public.has_feature('blueprint_library')$q$),
      ('blueprint_template_elements', $q$public.has_feature('blueprint_library')$q$)
    ) as t(tbl, expr)
  loop
    for pol in select policyname from pg_policies where schemaname = 'public' and tablename = rule.tbl loop
      execute format('drop policy %I on public.%I', pol.policyname, rule.tbl);
    end loop;
    execute format('alter table public.%I enable row level security', rule.tbl);
    execute format('create policy "Team reads" on public.%I for select to authenticated using (true)', rule.tbl);
    execute format('create policy "Switch on adds" on public.%I for insert to authenticated with check (%s)', rule.tbl, rule.expr);
    execute format('create policy "Switch on changes" on public.%I for update to authenticated using (%s) with check (%s)', rule.tbl, rule.expr, rule.expr);
    execute format('create policy "Switch on deletes" on public.%I for delete to authenticated using (%s)', rule.tbl, rule.expr);
  end loop;
end $$;

-- ─── 3. Clients: the team adds and edits, admins delete ─────────────────
drop policy if exists "Admins can manage clients" on clients;
drop policy if exists "Authenticated users can manage clients" on clients;
drop policy if exists "Authenticated users can read clients" on clients;
drop policy if exists "Team reads" on clients;
drop policy if exists "Team adds" on clients;
drop policy if exists "Team changes" on clients;
drop policy if exists "Admins delete" on clients;
create policy "Team reads" on clients for select to authenticated using (true);
create policy "Team adds" on clients for insert to authenticated with check (true);
create policy "Team changes" on clients for update to authenticated using (true) with check (true);
create policy "Admins delete" on clients for delete to authenticated using (public.is_admin());

drop policy if exists "Admins can manage client retainers" on client_retainers;
drop policy if exists "Authenticated users can read client retainers" on client_retainers;
-- "Authenticated users can manage client retainers" stays: editing a client's
-- services adds and removes retainer rows.

-- ─── 4. Tidy-ups ────────────────────────────────────────────────────────
drop function if exists public.bp_get_public_board(text);

revoke execute on function public.is_admin() from public, anon;
revoke execute on function public.has_feature(text) from public, anon;
revoke execute on function public.touch_last_seen() from public, anon;
revoke execute on function public.handle_new_auth_user() from public, anon, authenticated;
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.has_feature(text) to authenticated;
grant execute on function public.touch_last_seen() to authenticated;

alter function public.current_email() set search_path = public;
alter function public.update_updated_at() set search_path = public;
