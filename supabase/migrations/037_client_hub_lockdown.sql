-- Client hub lockdown (December 2026).
--
-- Which Monday board is a client's is only set through api/hub.js (op=connect,
-- admins only, service key), which checks the board is in the Client hub
-- workspace on Monday. So the team reads hub_clients but can't write it
-- directly, and one board belongs to one client only.

drop policy if exists "Team with client hub use hub clients" on hub_clients;
drop policy if exists "Team with client hub read hub clients" on hub_clients;
create policy "Team with client hub read hub clients" on hub_clients for select to authenticated
  using (public.has_feature('client_hub'));

create unique index if not exists hub_clients_board on hub_clients (monday_board_id) where monday_board_id is not null;
