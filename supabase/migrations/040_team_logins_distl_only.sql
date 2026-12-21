-- Only Distl people get a login (December 2026).
--
-- Sign in with Google needs Supabase sign-ups switched on, and any signed in
-- person reads every table here (migration 033). So the database itself
-- refuses every new login that isn't a distl.com.au address: a Google account
-- on any other domain, or anyone signing up with a password. Admin invites
-- (api/admin/invite.js) still work, for distl.com.au addresses only.
-- Existing logins are untouched, and Google links to them by email.
-- Client hub logins live in their own Supabase project, so they're not affected.

create or replace function public.only_distl_logins()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  provider text := coalesce(new.raw_app_meta_data ->> 'provider', 'email');
begin
  if lower(coalesce(new.email, '')) !~ '^[^@]+@distl\.com\.au$' then
    raise exception 'Only distl.com.au accounts can sign in';
  end if;
  -- Google: the address must be one Google has verified
  if provider = 'google' and coalesce((new.raw_user_meta_data ->> 'email_verified')::boolean, false) is not true then
    raise exception 'Only verified distl.com.au accounts can sign in';
  end if;
  -- Email and password: only through an admin's invite, never a self sign-up
  if provider = 'email' and new.invited_at is null then
    raise exception 'Ask an admin for an invite';
  end if;
  -- Any other provider is refused
  if provider not in ('google', 'email') then
    raise exception 'Only Google or an invite can make a login';
  end if;
  return new;
end;
$$;

revoke execute on function public.only_distl_logins() from public, anon, authenticated;

drop trigger if exists only_distl_logins on auth.users;
create trigger only_distl_logins
  before insert on auth.users
  for each row execute function public.only_distl_logins();
