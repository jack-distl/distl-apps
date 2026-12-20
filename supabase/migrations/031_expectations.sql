-- What we expect from a period (December 2026).
--
-- Results leads each service with what we expected, not with whether the
-- numbers went up: plenty of retainers are about holding ground or simply
-- doing the work. Every SEO plan period and every plan period can say:
--
--   aim          grow | hold | work   (Aiming to grow, Aiming to hold steady,
--                                      Doing the work). Null reads as grow
--                                      where there are targets, else work.
--   expectation  one or two plain sentences the client reads: what we
--                expect and hope for this period. Empty falls back to the goal.
--
-- Additive only: nullable columns, the existing policies cover them.

alter table service_plans add column if not exists aim text;
alter table service_plans add column if not exists expectation text;
alter table okr_periods add column if not exists aim text;
alter table okr_periods add column if not exists expectation text;

alter table service_plans drop constraint if exists service_plans_aim_check;
alter table service_plans add constraint service_plans_aim_check check (aim is null or aim in ('grow', 'hold', 'work'));
alter table okr_periods drop constraint if exists okr_periods_aim_check;
alter table okr_periods add constraint okr_periods_aim_check check (aim is null or aim in ('grow', 'hold', 'work'));
