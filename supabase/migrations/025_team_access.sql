-- Team access: who is an admin, and which features each person sees.
--
-- A person is matched by their login email, so an admin can add someone
-- before they ever sign in. Admins see everything. Everyone else sees a
-- feature when it is on for everyone (platform_features.everyone), unless
-- their own row switches it off; a feature off for everyone (a beta) shows
-- only to the people whose row switches it on.
--
-- Also closes the anonymous (not signed in) access to client_retainers that
-- was left over from early development.
-- Depends on: 001_core_tables.sql

-- ── team_members: keyed by email, with per-person switches ──────────────
alter table team_members drop constraint if exists team_members_role_check;
alter table team_members add constraint team_members_role_check check (role in ('admin', 'member', 'am', 'seo'));
alter table team_members alter column role set default 'member';
alter table team_members alter column name set default '';
alter table team_members add column if not exists features jsonb not null default '{}'::jsonb;
alter table team_members add column if not exists last_seen_at timestamptz;
create unique index if not exists team_members_email_lower on team_members (lower(email));

-- ── the features list, with whether each is on for everyone ─────────────
create table if not exists platform_features (
  key text primary key,
  everyone boolean not null default true,
  updated_at timestamptz not null default now()
);

-- ── helpers (security definer so policies can use them without recursion)
create or replace function public.current_email()
returns text language sql stable as $$
  select lower(coalesce(auth.jwt() ->> 'email', ''))
$$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from team_members
    where lower(email) = public.current_email() and role = 'admin'
  )
$$;

-- Does the signed-in person have a feature? For RLS on future beta tables.
create or replace function public.has_feature(feature text)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_admin() or coalesce(
    (select (tm.features ->> feature)::boolean from team_members tm where lower(tm.email) = public.current_email() and tm.features ? feature),
    (select pf.everyone from platform_features pf where pf.key = feature),
    true
  )
$$;

-- ── policies ────────────────────────────────────────────────────────────
alter table team_members enable row level security;
drop policy if exists "Authenticated users can read team members" on team_members;
drop policy if exists "Read own row or admin" on team_members;
drop policy if exists "Admins manage team members" on team_members;
create policy "Read own row or admin" on team_members for select to authenticated
  using (lower(email) = public.current_email() or public.is_admin());
create policy "Admins manage team members" on team_members for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

alter table platform_features enable row level security;
drop policy if exists "Signed in can read features" on platform_features;
drop policy if exists "Admins manage features" on platform_features;
create policy "Signed in can read features" on platform_features for select to authenticated using (true);
create policy "Admins manage features" on platform_features for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Anyone signed in can stamp their own last visit, nothing else.
create or replace function public.touch_last_seen()
returns void language sql security definer set search_path = public as $$
  update team_members set last_seen_at = now() where lower(email) = public.current_email()
$$;
grant execute on function public.touch_last_seen() to authenticated;

-- ── every new login gets a row (as a member) ────────────────────────────
create or replace function public.handle_new_auth_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into team_members (email, name, role)
  values (lower(new.email), coalesce(new.raw_user_meta_data ->> 'name', ''), 'member')
  on conflict do nothing;
  return new;
end
$$;
drop trigger if exists on_auth_user_created_team_member on auth.users;
create trigger on_auth_user_created_team_member
  after insert on auth.users for each row execute function public.handle_new_auth_user();

-- Everyone who can already sign in, as a member.
insert into team_members (email, name, role)
select lower(u.email), coalesce(u.raw_user_meta_data ->> 'name', ''), 'member'
from auth.users u where u.email is not null
on conflict do nothing;

-- Jack is the admin.
insert into team_members (email, name, role) values ('jack@distl.com.au', 'Jack', 'admin')
on conflict (email) do update set role = 'admin';

-- ── client_retainers: signed-in only ────────────────────────────────────
drop policy if exists "Anon can read client retainers" on client_retainers;
drop policy if exists "Anon can insert client retainers" on client_retainers;
drop policy if exists "Anon can update client retainers" on client_retainers;
drop policy if exists "Anon can delete client retainers" on client_retainers;
