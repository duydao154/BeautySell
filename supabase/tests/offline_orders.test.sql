-- Tests for outside (offline) sales. Each check prints PASS <name> or FAIL <name>.
-- Run: bash supabase/tests/run.sh supabase/tests/offline_orders.test.sql supabase/migrations/20261221100000_offline_orders.sql
\set A '''aaaaaaaa-0000-0000-0000-000000000001'''
\set SHOP_A '''13638580-6cdb-47a4-9f81-60709c7884f5'''

-- Mail hook configured, so app orders call net.http_post.
insert into vault.decrypted_secrets values ('send_mail_service_key', 'test-key');

-- Owner A from here on (product A: quantity 5, price 50).
select set_config('request.jwt.claim.sub', 'a4f3d519-331e-4927-b17c-a4bf627bd66f', false) is not null as owner_a \gset

-- 1. Sale today: fulfilled order with the given price, stock taken off, app price untouched.
select public.create_offline_order(:SHOP_A, current_date, '  Lan  ',
  '[{"product_id":"aaaaaaaa-0000-0000-0000-000000000001","quantity":2,"price":42.50}]') as ref1 \gset

select case when :'ref1' ~ '^OS[0-9A-F]{6}$' then 'PASS offline_reference_format' else 'FAIL offline_reference_format ' || :'ref1' end;

select case when o.channel = 'offline' and o.status = 'fulfilled' and o.expires_at is null
             and o.fulfilled_at is not null and o.contact_value is null and o.customer_name = 'Lan'
             and oi.quantity = 2 and oi.price_at_purchase = 42.50
  then 'PASS offline_creates_fulfilled' else 'FAIL offline_creates_fulfilled' end
from public.orders o join public.order_items oi on oi.order_id = o.id
where o.order_reference = :'ref1';

select case when quantity = 3 and reserved_quantity = 0 and price = 50 and status = 'available'
  then 'PASS offline_takes_stock' else 'FAIL offline_takes_stock q=' || quantity || ' p=' || price end
from public.products where id = :A;

-- 2. No email for outside sales, but app orders still send one.
select case when count(*) = 0 then 'PASS offline_no_email' else 'FAIL offline_no_email' end from net.calls;

-- 3. Back-dated sale counts on its own date.
select public.create_offline_order(:SHOP_A, current_date - 3, null,
  '[{"product_id":"aaaaaaaa-0000-0000-0000-000000000001","quantity":1,"price":0}]') as ref2 \gset
select case when fulfilled_at::date = current_date - 3 and customer_name is null
  then 'PASS offline_backdated' else 'FAIL offline_backdated ' || fulfilled_at end
from public.orders where order_reference = :'ref2';
-- quantity now 2

-- 4. Rejected inputs.
create function pg_temp.expect_error(p_name text, p_sql text, p_token text) returns text language plpgsql as $$
begin
  execute p_sql;
  return 'FAIL ' || p_name || ' (no error)';
exception when others then
  if sqlerrm like p_token then return 'PASS ' || p_name; end if;
  return 'FAIL ' || p_name || ' (' || sqlerrm || ')';
end $$;

select pg_temp.expect_error('offline_future_date_rejected',
  $q$select public.create_offline_order('13638580-6cdb-47a4-9f81-60709c7884f5', current_date + 1, null,
     '[{"product_id":"aaaaaaaa-0000-0000-0000-000000000001","quantity":1,"price":1}]')$q$, 'invalid_sale_date');
select pg_temp.expect_error('offline_null_date_rejected',
  $q$select public.create_offline_order('13638580-6cdb-47a4-9f81-60709c7884f5', null, null,
     '[{"product_id":"aaaaaaaa-0000-0000-0000-000000000001","quantity":1,"price":1}]')$q$, 'invalid_sale_date');
select pg_temp.expect_error('offline_empty_items_rejected',
  $q$select public.create_offline_order('13638580-6cdb-47a4-9f81-60709c7884f5', current_date, null, '[]')$q$, 'invalid_items');
select pg_temp.expect_error('offline_rejects_duplicate_product',
  $q$select public.create_offline_order('13638580-6cdb-47a4-9f81-60709c7884f5', current_date, null,
     '[{"product_id":"aaaaaaaa-0000-0000-0000-000000000001","quantity":1,"price":1},
       {"product_id":"aaaaaaaa-0000-0000-0000-000000000001","quantity":1,"price":1}]')$q$, 'invalid_items');
select pg_temp.expect_error('offline_negative_price_rejected',
  $q$select public.create_offline_order('13638580-6cdb-47a4-9f81-60709c7884f5', current_date, null,
     '[{"product_id":"aaaaaaaa-0000-0000-0000-000000000001","quantity":1,"price":-1}]')$q$, 'invalid_items');
select pg_temp.expect_error('offline_three_decimals_rejected',
  $q$select public.create_offline_order('13638580-6cdb-47a4-9f81-60709c7884f5', current_date, null,
     '[{"product_id":"aaaaaaaa-0000-0000-0000-000000000001","quantity":1,"price":1.005}]')$q$, 'invalid_items');
select pg_temp.expect_error('offline_string_price_rejected',
  $q$select public.create_offline_order('13638580-6cdb-47a4-9f81-60709c7884f5', current_date, null,
     '[{"product_id":"aaaaaaaa-0000-0000-0000-000000000001","quantity":1,"price":"1"}]')$q$, 'invalid_items');
select pg_temp.expect_error('offline_zero_quantity_rejected',
  $q$select public.create_offline_order('13638580-6cdb-47a4-9f81-60709c7884f5', current_date, null,
     '[{"product_id":"aaaaaaaa-0000-0000-0000-000000000001","quantity":0,"price":1}]')$q$, 'invalid_items');
select pg_temp.expect_error('offline_foreign_product_rejected',
  $q$select public.create_offline_order('13638580-6cdb-47a4-9f81-60709c7884f5', current_date, null,
     '[{"product_id":"bbbbbbbb-0000-0000-0000-000000000002","quantity":1,"price":1}]')$q$, 'product_not_found:%');

-- 5. Reserved stock is not free: quantity 2, buyer reserves 1 -> 1 free.
select public.create_order(:SHOP_A, 'whatsapp',
  '[{"product_id":"aaaaaaaa-0000-0000-0000-000000000001","quantity":1}]', '+84000000000', 'Buyer') as app_ref \gset

select case when count(*) = 1 then 'PASS app_order_still_emails' else 'FAIL app_order_still_emails ' || count(*) end from net.calls;

select pg_temp.expect_error('offline_respects_reserved',
  $q$select public.create_offline_order('13638580-6cdb-47a4-9f81-60709c7884f5', current_date, null,
     '[{"product_id":"aaaaaaaa-0000-0000-0000-000000000001","quantity":2,"price":1}]')$q$, 'sale_exceeds_free_stock:%');
select case when quantity = 2 and reserved_quantity = 1 then 'PASS offline_rejected_keeps_stock' else 'FAIL offline_rejected_keeps_stock' end
from public.products where id = :A;

-- Rejected sale leaves no order behind.
select case when count(*) = 2 then 'PASS offline_rejected_no_order' else 'FAIL offline_rejected_no_order ' || count(*) end
from public.orders where channel = 'offline';

-- 6. Selling the last free unit flips to sold_out.
select public.create_offline_order(:SHOP_A, current_date, null,
  '[{"product_id":"aaaaaaaa-0000-0000-0000-000000000001","quantity":1,"price":10}]') as ref3 \gset
select case when status = 'sold_out' and quantity = 1 and reserved_quantity = 1
  then 'PASS offline_sets_sold_out' else 'FAIL offline_sets_sold_out ' || status end
from public.products where id = :A;

-- 7. Cancel puts stock back and reopens the product.
select public.cancel_offline_order(id) from public.orders where order_reference = :'ref1';
select case when o.status = 'cancelled' and p.quantity = 3 and p.status = 'available'
  then 'PASS cancel_offline_restores' else 'FAIL cancel_offline_restores ' || o.status || ' ' || p.quantity || ' ' || p.status end
from public.orders o, public.products p where o.order_reference = :'ref1' and p.id = :A;

select pg_temp.expect_error('cancel_offline_twice_rejected',
  format('select public.cancel_offline_order(%L)', (select id from public.orders where order_reference = :'ref1')), 'order_not_found');
select pg_temp.expect_error('cancel_offline_rejects_app_order',
  format('select public.cancel_offline_order(%L)', (select id from public.orders where order_reference = :'app_ref')), 'order_not_found');

-- 8. Hidden product: sale works, status stays hidden; cancel keeps it hidden.
update public.products set status = 'hidden' where id = :A;
select public.create_offline_order(:SHOP_A, current_date, null,
  '[{"product_id":"aaaaaaaa-0000-0000-0000-000000000001","quantity":2,"price":5}]') as ref4 \gset
select case when status = 'hidden' and quantity = 1 then 'PASS offline_keeps_hidden' else 'FAIL offline_keeps_hidden ' || status end
from public.products where id = :A;
select public.cancel_offline_order(id) from public.orders where order_reference = :'ref4';
select case when status = 'hidden' and quantity = 3 then 'PASS cancel_offline_keeps_hidden' else 'FAIL cancel_offline_keeps_hidden ' || status end
from public.products where id = :A;
update public.products set status = 'available' where id = :A;

-- 9. Another owner can't sell from or cancel in shop A.
select set_config('request.jwt.claim.sub', 'b0000000-0000-0000-0000-000000000002', false) is not null as owner_b \gset
select pg_temp.expect_error('offline_other_owner_rejected',
  $q$select public.create_offline_order('13638580-6cdb-47a4-9f81-60709c7884f5', current_date, null,
     '[{"product_id":"aaaaaaaa-0000-0000-0000-000000000001","quantity":1,"price":1}]')$q$, 'shop_not_found');
select pg_temp.expect_error('cancel_offline_other_owner_rejected',
  format('select public.cancel_offline_order(%L)', (select id from public.orders where order_reference = :'ref3')), 'order_not_found');

-- 10. Channel constraint.
select case when count(*) > 0 then 'PASS offline_channel_allowed' else 'FAIL offline_channel_allowed' end
from public.orders where channel = 'offline';
select pg_temp.expect_error('unknown_channel_rejected',
  $q$insert into public.orders (shop_id, order_reference, channel) values ('13638580-6cdb-47a4-9f81-60709c7884f5', 'ZZZZZZZZ', 'sms')$q$,
  '%orders_channel_check%');

-- 11. anon can't call the functions.
select case when not has_function_privilege('anon', 'public.create_offline_order(uuid, date, text, jsonb, text)', 'execute')
             and not has_function_privilege('anon', 'public.cancel_offline_order(uuid)', 'execute')
  then 'PASS offline_not_for_anon' else 'FAIL offline_not_for_anon' end;

-- 12. The owner's time zone decides "today" and the back-dated sale time.
select set_config('request.jwt.claim.sub', 'a4f3d519-331e-4927-b17c-a4bf627bd66f', false) is not null as owner_a_again \gset
select public.create_offline_order(:SHOP_A, current_date - 3, null,
  '[{"product_id":"aaaaaaaa-0000-0000-0000-000000000001","quantity":1,"price":1}]', 'Asia/Ho_Chi_Minh') as ref_tz \gset
select case when fulfilled_at = ((current_date - 3) + time '12:00') at time zone 'Asia/Ho_Chi_Minh'
  then 'PASS offline_backdated_in_owner_zone' else 'FAIL offline_backdated_in_owner_zone ' || fulfilled_at end
from public.orders where order_reference = :'ref_tz';

-- UTC+14: the owner's today may already be tomorrow in UTC; it must be accepted and stamped now().
select public.create_offline_order(:SHOP_A, (now() at time zone 'Etc/GMT-14')::date, null,
  '[{"product_id":"aaaaaaaa-0000-0000-0000-000000000001","quantity":1,"price":1}]', 'Etc/GMT-14') as ref_ahead \gset
select case when fulfilled_at > now() - interval '1 minute'
  then 'PASS offline_today_in_owner_zone' else 'FAIL offline_today_in_owner_zone ' || fulfilled_at end
from public.orders where order_reference = :'ref_ahead';

select pg_temp.expect_error('offline_bad_time_zone_rejected',
  $q$select public.create_offline_order('13638580-6cdb-47a4-9f81-60709c7884f5', current_date, null,
     '[{"product_id":"aaaaaaaa-0000-0000-0000-000000000001","quantity":1,"price":1}]', 'Mars/Olympus')$q$, 'invalid_sale_date');

-- Rejected calls left stock alone (review: focus 3 asked for "stock unchanged").
select case when quantity = 1 and reserved_quantity = 1 then 'PASS rejected_calls_keep_stock' else 'FAIL rejected_calls_keep_stock q=' || quantity end
from public.products where id = :A;
