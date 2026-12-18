-- Test seed: two owners, two shops, one product each (plus EAN products added by run.sh).
insert into auth.users values ('a4f3d519-331e-4927-b17c-a4bf627bd66f'), ('b0000000-0000-0000-0000-000000000002');
insert into public.shops (id, owner_id, name, slug) values
  ('13638580-6cdb-47a4-9f81-60709c7884f5', 'a4f3d519-331e-4927-b17c-a4bf627bd66f', 'Beauty Shop', 'H-shop'),
  ('4f157d21-5187-49be-b106-2a4c45fdee77', 'b0000000-0000-0000-0000-000000000002', 'Duy Test Shop', 'duy-shop');
insert into public.products (id, shop_id, name, price, quantity, status, ean) values
  ('aaaaaaaa-0000-0000-0000-000000000001', '13638580-6cdb-47a4-9f81-60709c7884f5', 'Test product A', 50, 5, 'available', '9990000000001'),
  ('bbbbbbbb-0000-0000-0000-000000000002', '4f157d21-5187-49be-b106-2a4c45fdee77', 'Test product B', 20, 5, 'available', null);
