-- Tests for product_purchases. Each check prints PASS <name> or FAIL <name>.
\set A '''aaaaaaaa-0000-0000-0000-000000000001'''
\set OWNER_A '''a4f3d519-331e-4927-b17c-a4bf627bd66f'''
\set OWNER_B '''b0000000-0000-0000-0000-000000000002'''

-- Task 1 checks run in a transaction that is rolled back, so later checks see clean data.
begin;

insert into public.product_purchases (product_id, purchased_on, invoice_number, quantity, unit_cost, unit_rrp)
values (:A, '2026-04-10', 'T-0001', 1, 36.36, 90.90), (:A, '2026-07-14', 'T-0002', 3, 19.40, 77.62);
select case when cost_price = 19.40 and rrp_price = 77.62 then 'PASS latest_wins' else 'FAIL latest_wins' end
from public.products where id = :A;

savepoint tie;
insert into public.product_purchases (product_id, purchased_on, invoice_number, quantity, unit_cost)
values (:A, '2026-09-01', '5101400450', 1, 10.00), (:A, '2026-09-01', '5101400451', 1, 12.00);
select case when cost_price = 12.00 then 'PASS same_day_tiebreak' else 'FAIL same_day_tiebreak' end
from public.products where id = :A;
rollback to savepoint tie;

delete from public.product_purchases where product_id = :A and invoice_number = 'T-0002';
select case when cost_price = 36.36 and rrp_price = 90.90 then 'PASS delete_falls_back_previous' else 'FAIL delete_falls_back_previous' end
from public.products where id = :A;
savepoint del_all;
delete from public.product_purchases where product_id = :A;
select case when cost_price is null and rrp_price is null then 'PASS delete_falls_back_null' else 'FAIL delete_falls_back_null' end
from public.products where id = :A;
rollback to savepoint del_all;

do $$ begin
  insert into public.product_purchases (product_id, purchased_on, invoice_number, quantity, unit_cost)
  values ('aaaaaaaa-0000-0000-0000-000000000001', '2026-04-11', 'T-0001', 1, 1);
  raise notice 'FAIL duplicate_rejected';
exception when unique_violation then raise notice 'PASS duplicate_rejected';
end $$;

do $$ begin
  insert into public.product_purchases (product_id, purchased_on, invoice_number, quantity, unit_cost)
  values ('aaaaaaaa-0000-0000-0000-000000000001', '2026-04-11', 'T-0003', 0, 1);
  raise notice 'FAIL qty_positive';
exception when check_violation then raise notice 'PASS qty_positive';
end $$;

set local role anon;
do $$ begin
  perform 1 from public.product_purchases;
  raise notice 'FAIL anon_denied_select';
exception when insufficient_privilege then raise notice 'PASS anon_denied_select';
end $$;
do $$ begin
  insert into public.product_purchases (product_id, purchased_on, invoice_number, quantity, unit_cost)
  values ('aaaaaaaa-0000-0000-0000-000000000001', '2026-04-11', 'T-0004', 1, 1);
  raise notice 'FAIL anon_denied_insert';
exception when insufficient_privilege then raise notice 'PASS anon_denied_insert';
end $$;
reset role;

set local role authenticated;
select set_config('request.jwt.claim.sub', :OWNER_B, true);
select case when count(*) = 0 then 'PASS other_owner_hidden_select' else 'FAIL other_owner_hidden_select' end
from public.product_purchases;
do $$ begin
  insert into public.product_purchases (product_id, purchased_on, invoice_number, quantity, unit_cost)
  values ('aaaaaaaa-0000-0000-0000-000000000001', '2026-04-11', 'T-0005', 1, 1);
  raise notice 'FAIL other_owner_hidden_insert';
exception when insufficient_privilege then raise notice 'PASS other_owner_hidden_insert';
end $$;
select set_config('request.jwt.claim.sub', :OWNER_A, true);
select case when count(*) = 1 then 'PASS owner_sees_own' else 'FAIL owner_sees_own' end
from public.product_purchases;
insert into public.product_purchases (product_id, purchased_on, invoice_number, quantity, unit_cost, unit_rrp)
values (:A, '2026-12-01', 'T-0006', 2, 20.00, 50.00);
select case when cost_price = 20.00 then 'PASS owner_insert_syncs' else 'FAIL owner_insert_syncs' end
from public.products where id = :A;
reset role;

select case when count(*) = 0 then 'PASS public_view_clean' else 'FAIL public_view_clean' end
from information_schema.columns
where table_schema = 'public' and table_name = 'products_public'
  and column_name in ('cost_price', 'rrp_price', 'unit_cost');

rollback;
