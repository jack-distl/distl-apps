-- SEO Foundations becomes a choice per sitemap. A sitemap is either just the
-- client's current site, or the SEO Foundations plan for a web build (which
-- adds Templates, URL Architecture and Copywriting). Every sitemap made before
-- this was made as SEO Foundations, so existing rows stay on; the app sets it
-- explicitly when a new sitemap is started.
alter table public.sitemaps add column if not exists is_foundations boolean not null default true;
