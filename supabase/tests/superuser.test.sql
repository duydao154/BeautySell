-- Tests for the superuser role. Each check prints PASS <name> or FAIL <name>.
-- Run: bash supabase/tests/run.sh supabase/tests/superuser.test.sql supabase/migrations/20261219140000_superuser.sql
\set OWNER_A '''a4f3d519-331e-4927-b17c-a4bf627bd66f'''
\set OWNER_B '''b0000000-0000-0000-0000-000000000002'''
\set SUPER '''c0000000-0000-0000-0000-000000000003'''
\set NEWBIE '''d0000000-0000-0000-0000-000000000004'''
\set SHOP_A '''13638580-6cdb-47a4-9f81-60709c7884f5'''
\set SHOP_B '''4f157d21-5187-49be-b106-2a4c45fdee77'''
\set PROD_B '''bbbbbbbb-0000-0000-0000-000000000002'''

update auth.users set email = 'owner-a@test.local' where id = :OWNER_A;
update auth.users set email = 'owner-b@test.local' where id = :OWNER_B;
insert into auth.users (id, email) values (:SUPER, 'super@test.local'), (:NEWBIE, 'Newbie@Test.local');
insert into public.superusers (user_id) values (:SUPER);

-- Pending order in shop B, placed as a buyer.
select public.create_order(:SHOP_B, 'whatsapp',
  '[{"product_id":"bbbbbbbb-0000-0000-0000-000000000002","quantity":1}]', '+84000000000', 'Buyer') is not null as placed \gset

-- ---------------------------------------------------------------------------
-- Guards (run as postgres, like the SQL editor)
-- ---------------------------------------------------------------------------
do $$ begin
  insert into public.superusers (user_id) values ('a4f3d519-331e-4927-b17c-a4bf627bd66f');
  raise notice 'FAIL owner_cannot_become_superuser';
exception when others then
  if sqlerrm like 'owner_is_superuser:%' then raise notice 'PASS owner_cannot_become_superuser';
  else raise notice 'FAIL owner_cannot_become_superuser (%)', sqlerrm; end if;
end $$;

do $$ begin
  insert into public.shops (owner_id, name, slug) values ('c0000000-0000-0000-0000-000000000003', 'X', 'x');
  raise notice 'FAIL superuser_cannot_own_shop';
exception when others then
  if sqlerrm like 'owner_is_superuser:%' then raise notice 'PASS superuser_cannot_own_shop';
  else raise notice 'FAIL superuser_cannot_own_shop (%)', sqlerrm; end if;
end $$;

do $$ begin
  insert into public.shops (owner_id, name, slug) values ('a4f3d519-331e-4927-b17c-a4bf627bd66f', 'Second', 'second');
  raise notice 'FAIL one_shop_per_owner';
exception when others then
  if sqlerrm like 'owner_has_shop:%' then raise notice 'PASS one_shop_per_owner';
  else raise notice 'FAIL one_shop_per_owner (%)', sqlerrm; end if;
end $$;

-- ---------------------------------------------------------------------------
-- Anon
-- ---------------------------------------------------------------------------
begin;
set local role anon;

do $$ begin
  perform 1 from public.shops;
  raise notice 'FAIL anon_cannot_list_shops';
exception when insufficient_privilege then raise notice 'PASS anon_cannot_list_shops';
end $$;

select case when count(*) = 1 and min(name) = 'Duy Test Shop' then 'PASS anon_get_public_shop' else 'FAIL anon_get_public_shop' end
from public.get_public_shop('duy-shop');

select case when count(*) = 0 then 'PASS anon_get_public_shop_unknown' else 'FAIL anon_get_public_shop_unknown' end
from public.get_public_shop('nope');

select case when count(*) > 0 then 'PASS anon_products_public_still_works' else 'FAIL anon_products_public_still_works' end
from public.products_public where shop_slug = 'duy-shop';

do $$ begin
  perform public.superuser_list_shops();
  raise notice 'FAIL anon_cannot_list_via_rpc';
exception when insufficient_privilege then raise notice 'PASS anon_cannot_list_via_rpc';
end $$;
commit;

-- ---------------------------------------------------------------------------
-- Owner A (normal admin)
-- ---------------------------------------------------------------------------
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub', :OWNER_A, true);

select case when public.is_superuser() = false then 'PASS owner_not_superuser' else 'FAIL owner_not_superuser' end;

select case when count(*) = 1 and min(id::text) = '13638580-6cdb-47a4-9f81-60709c7884f5'
  then 'PASS owner_sees_only_own_shop' else 'FAIL owner_sees_only_own_shop ' || count(*) end
from public.shops;

select case when count(*) = 0 then 'PASS owner_cannot_see_other_products' else 'FAIL owner_cannot_see_other_products' end
from public.products where shop_id = :SHOP_B;

select case when count(*) = 0 then 'PASS owner_cannot_see_other_orders' else 'FAIL owner_cannot_see_other_orders' end
from public.orders where shop_id = :SHOP_B;

update public.shops set name = 'Beauty Shop renamed' where id = :SHOP_A;
select case when name = 'Beauty Shop renamed' then 'PASS owner_can_rename_own_shop' else 'FAIL owner_can_rename_own_shop' end
from public.shops where id = :SHOP_A;

do $$ begin
  update public.shops set owner_id = 'd0000000-0000-0000-0000-000000000004'
  where id = '13638580-6cdb-47a4-9f81-60709c7884f5';
  raise notice 'FAIL owner_cannot_change_owner';
exception when insufficient_privilege then raise notice 'PASS owner_cannot_change_owner';
end $$;

delete from public.shops where id = :SHOP_A;
select case when count(*) = 1 then 'PASS owner_cannot_delete_shop' else 'FAIL owner_cannot_delete_shop' end
from public.shops where id = :SHOP_A;

do $$ begin
  insert into public.shops (owner_id, name, slug) values ('d0000000-0000-0000-0000-000000000004', 'Mine', 'mine');
  raise notice 'FAIL owner_cannot_create_shop';
exception when insufficient_privilege then raise notice 'PASS owner_cannot_create_shop';
end $$;

do $$ begin
  perform public.superuser_list_shops();
  raise notice 'FAIL owner_cannot_list_via_rpc';
exception when others then
  if sqlerrm = 'not_superuser' then raise notice 'PASS owner_cannot_list_via_rpc';
  else raise notice 'FAIL owner_cannot_list_via_rpc (%)', sqlerrm; end if;
end $$;

do $$ begin
  perform public.superuser_user_id_by_email('owner-b@test.local');
  raise notice 'FAIL owner_cannot_lookup_email';
exception when others then
  if sqlerrm = 'not_superuser' then raise notice 'PASS owner_cannot_lookup_email';
  else raise notice 'FAIL owner_cannot_lookup_email (%)', sqlerrm; end if;
end $$;

do $$ begin
  perform 1 from public.superusers;
  raise notice 'FAIL owner_cannot_read_superusers';
exception when insufficient_privilege then raise notice 'PASS owner_cannot_read_superusers';
end $$;

do $$ begin
  insert into public.superusers (user_id) values ('a4f3d519-331e-4927-b17c-a4bf627bd66f');
  raise notice 'FAIL owner_cannot_make_self_superuser';
exception when insufficient_privilege then raise notice 'PASS owner_cannot_make_self_superuser';
end $$;
commit;

-- Owner A calling cancel_order on a shop B order id must fail.
select id as order_b from public.orders where shop_id = :SHOP_B and status = 'pending' limit 1 \gset
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub', :OWNER_A, true);
select set_config('test.order_b', :'order_b', true);
do $$ begin
  perform public.cancel_order(current_setting('test.order_b')::uuid);
  raise notice 'FAIL owner_cannot_cancel_other_order';
exception when others then
  if sqlerrm = 'order_not_found_or_not_pending' then raise notice 'PASS owner_cannot_cancel_other_order';
  else raise notice 'FAIL owner_cannot_cancel_other_order (%)', sqlerrm; end if;
end $$;
commit;

-- ---------------------------------------------------------------------------
-- Superuser
-- ---------------------------------------------------------------------------
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub', :SUPER, true);

select case when public.is_superuser() then 'PASS superuser_flag' else 'FAIL superuser_flag' end;

select case when count(*) = 2 then 'PASS superuser_sees_all_shops' else 'FAIL superuser_sees_all_shops ' || count(*) end
from public.shops;

select case when count(*) = 2 and bool_and(owner_email is not null)
  then 'PASS superuser_list_shops' else 'FAIL superuser_list_shops' end
from public.superuser_list_shops();

select case when public.superuser_user_id_by_email('  newbie@test.LOCAL ') = :NEWBIE
  then 'PASS superuser_email_lookup_case_insensitive' else 'FAIL superuser_email_lookup_case_insensitive' end;

do $$ begin
  perform public.superuser_user_id_by_email('ghost@test.local');
  raise notice 'FAIL superuser_email_lookup_unknown';
exception when others then
  if sqlerrm = 'user_not_found' then raise notice 'PASS superuser_email_lookup_unknown';
  else raise notice 'FAIL superuser_email_lookup_unknown (%)', sqlerrm; end if;
end $$;

-- Products in both shops.
select case when count(distinct shop_id) = 2 then 'PASS superuser_reads_all_products' else 'FAIL superuser_reads_all_products' end
from public.products;

update public.products set price = 21 where id = :PROD_B;
select case when price = 21 then 'PASS superuser_updates_other_product' else 'FAIL superuser_updates_other_product' end
from public.products where id = :PROD_B;

insert into public.products (shop_id, name, price, quantity, status) values (:SHOP_B, 'Super product', 9, 1, 'available');
select case when count(*) = 1 then 'PASS superuser_inserts_product' else 'FAIL superuser_inserts_product' end
from public.products where shop_id = :SHOP_B and name = 'Super product';

delete from public.products where shop_id = :SHOP_B and name = 'Super product';
select case when count(*) = 0 then 'PASS superuser_deletes_product' else 'FAIL superuser_deletes_product' end
from public.products where shop_id = :SHOP_B and name = 'Super product';

insert into public.categories (shop_id, name) values (:SHOP_A, 'Super cat');
select case when count(*) = 1 then 'PASS superuser_inserts_category' else 'FAIL superuser_inserts_category' end
from public.categories where shop_id = :SHOP_A and name = 'Super cat';

insert into public.product_purchases (product_id, purchased_on, invoice_number, quantity, unit_cost)
values (:PROD_B, '2026-12-01', 'INV-SUPER', 1, 5);
select case when count(*) = 1 then 'PASS superuser_inserts_purchase' else 'FAIL superuser_inserts_purchase' end
from public.product_purchases where invoice_number = 'INV-SUPER';

select public.fulfil_order(id) from public.orders where shop_id = :SHOP_B and status = 'pending';
select case when count(*) = 1 then 'PASS superuser_fulfils_other_order' else 'FAIL superuser_fulfils_other_order' end
from public.orders where shop_id = :SHOP_B and status = 'fulfilled';

select case when (public.ai_sales_summary(:SHOP_B, now() - interval '1 day', now() + interval '1 day')->>'orderCount')::int = 1
  and (public.ai_sales_summary(:SHOP_A, now() - interval '1 day', now() + interval '1 day')->>'orderCount')::int = 0
  then 'PASS sales_summary_scoped_by_shop' else 'FAIL sales_summary_scoped_by_shop' end;

-- Shop management.
insert into public.shops (owner_id, name, slug) values (:NEWBIE, 'New Shop', 'new-shop');
select case when count(*) = 1 then 'PASS superuser_creates_shop' else 'FAIL superuser_creates_shop' end
from public.shops where slug = 'new-shop';

do $$ begin
  update public.shops set owner_id = 'b0000000-0000-0000-0000-000000000002' where slug = 'new-shop';
  raise notice 'FAIL assign_owner_who_has_shop_rejected';
exception when others then
  if sqlerrm like 'owner_has_shop:%' then raise notice 'PASS assign_owner_who_has_shop_rejected';
  else raise notice 'FAIL assign_owner_who_has_shop_rejected (%)', sqlerrm; end if;
end $$;

delete from public.shops where slug = 'new-shop';
select case when count(*) = 0 then 'PASS superuser_deletes_shop' else 'FAIL superuser_deletes_shop' end
from public.shops where slug = 'new-shop';

update public.shops set owner_id = :NEWBIE where id = :SHOP_B;
select case when owner_id = :NEWBIE then 'PASS superuser_reassigns_owner' else 'FAIL superuser_reassigns_owner' end
from public.shops where id = :SHOP_B;
commit;

-- New owner now manages shop B; old owner lost it.
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub', :NEWBIE, true);
select case when count(*) = 1 then 'PASS new_owner_sees_shop' else 'FAIL new_owner_sees_shop' end
from public.products where id = :PROD_B;
select set_config('request.jwt.claim.sub', :OWNER_B, true);
select case when count(*) = 0 then 'PASS old_owner_lost_shop' else 'FAIL old_owner_lost_shop' end
from public.products where id = :PROD_B;
commit;
