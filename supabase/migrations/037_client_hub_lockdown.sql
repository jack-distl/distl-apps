-- Client hub lockdown (December 2026).
--
-- A client's connection is one Monday board, set only through api/hub.js
-- (op=connect: admins only, service key, from the board's pasted link). So
-- the team reads hub_clients but can't write it directly, and one board
-- belongs to one client only.

drop policy if exists "Team with client hub use hub clients" on hub_clients;
drop policy if exists "Team with client hub read hub clients" on hub_clients;
create policy "Team with client hub read hub clients" on hub_clients for select to authenticated
  using (public.has_feature('client_hub'));

create unique index if not exists hub_clients_board on hub_clients (monday_board_id) where monday_board_id is not null;
