-- 035: each review keeps its own list of priority keywords.
--
-- A row in sitemap_version_keyword_positions is one keyword in one review,
-- so flagging it there records the list as it stood that period. Results
-- reports each SEO period's ranking on that period's list only (average
-- position, and how many improved, held and dropped since the review
-- before), so swapping a keyword in or out later never rewrites history.
--
-- A priority keyword the rank tracker didn't return still gets a row, with
-- no position, so it shows as not ranking.
--
-- The list a review starts with (the app, the connector and the one-off
-- backfill all use defaultPriorityKeywordIds in src/lib/sitemap/perf.js):
-- the previous review's flags, or for the first review the primary keyword
-- of every priority page and every page under a priority hub.

alter table sitemap_version_keyword_positions
  add column if not exists is_priority boolean not null default false;

create index if not exists idx_sitemap_vkp_priority
  on sitemap_version_keyword_positions(version_id) where is_priority;
