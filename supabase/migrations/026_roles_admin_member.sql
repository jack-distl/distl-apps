-- Roles are just admin or member. Rob's login goes (the team signs in as
-- digital@ for now). Depends on: 025_team_access.sql

update team_members set role = 'member' where role not in ('admin', 'member');
alter table team_members drop constraint if exists team_members_role_check;
alter table team_members add constraint team_members_role_check check (role in ('admin', 'member'));

delete from team_members where lower(email) = 'rob@distl.com.au';
delete from auth.users where lower(email) = 'rob@distl.com.au';
