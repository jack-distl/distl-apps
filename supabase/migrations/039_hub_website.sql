-- Client hub: the client's website (December 2026). The request form's page
-- field is just the path after it. Blank falls back to the client's sitemap
-- domain. Written through api/hub.js only (037), like the board.
alter table hub_clients add column if not exists website text;
