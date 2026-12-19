-- Tests for hidden products. Each check prints PASS <name> or FAIL <name>.
-- Run: bash supabase/tests/run.sh supabase/tests/hide_product.test.sql supabase/migrations/20261219120000_hide_product.sql
\set A '''aaaaaaaa-0000-0000-0000-000000000001'''
\set SHOP_A '''13638580-6cdb-47a4-9f81-60709c7884f5'''

select case when count(*) = 1 then 'PASS visible_when_available' else 'FAIL visible_when_available' end
from public.products_public where id = :A;

update public.products set status = 'hidden' where id = :A;

select case when count(*) = 0 then 'PASS hidden_not_in_public_view' else 'FAIL hidden_not_in_public_view' end
from public.products_public where id = :A;

do $$ begin
  perform public.create_order('13638580-6cdb-47a4-9f81-60709c7884f5', 'whatsapp',
    '[{"product_id":"aaaaaaaa-0000-0000-0000-000000000001","quantity":1}]', '+84000000000', 'Buyer');
  raise notice 'FAIL hidden_not_orderable';
exception when others then
  if sqlerrm like 'product_unavailable:%' then raise notice 'PASS hidden_not_orderable';
  else raise notice 'FAIL hidden_not_orderable (%)', sqlerrm; end if;
end $$;

-- Order placed while available, product hidden before fulfilment: stays hidden.
update public.products set status = 'available' where id = :A;
select public.create_order(:SHOP_A, 'whatsapp',
  '[{"product_id":"aaaaaaaa-0000-0000-0000-000000000001","quantity":2}]', '+84000000000', 'Buyer') is not null as placed \gset
update public.products set status = 'hidden' where id = :A;

select set_config('request.jwt.claim.sub', 'a4f3d519-331e-4927-b17c-a4bf627bd66f', false);
select public.fulfil_order(id) from public.orders where shop_id = :SHOP_A and status = 'pending';

select case when status = 'hidden' and quantity = 3 and reserved_quantity = 0
  then 'PASS fulfil_keeps_hidden' else 'FAIL fulfil_keeps_hidden ' || status end
from public.products where id = :A;

-- Unhide restores visibility.
update public.products set status = 'available' where id = :A;
select case when count(*) = 1 then 'PASS unhide_visible_again' else 'FAIL unhide_visible_again' end
from public.products_public where id = :A;

do $$ begin
  update public.products set status = 'archived' where id = 'aaaaaaaa-0000-0000-0000-000000000001';
  raise notice 'FAIL unknown_status_rejected';
exception when check_violation then raise notice 'PASS unknown_status_rejected';
end $$;
