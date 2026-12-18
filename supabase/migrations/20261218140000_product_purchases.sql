-- Purchase history: one row per receipt line, owner-only.
-- products.cost_price / rrp_price are kept equal to the LATEST purchase
-- (purchased_on desc, invoice_number desc) by a trigger, instead of an average.

begin;

create table if not exists public.product_purchases (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  purchased_on date not null,
  invoice_number text not null,
  order_number text,
  quantity integer not null check (quantity > 0),
  unit_cost numeric(10,2) not null check (unit_cost >= 0),
  unit_rrp numeric(10,2) check (unit_rrp >= 0),
  discount_pct smallint check (discount_pct between 0 and 100),
  created_at timestamptz not null default now(),
  constraint product_purchases_product_invoice_key unique (product_id, invoice_number)
);

create index if not exists product_purchases_product_date_idx
  on public.product_purchases (product_id, purchased_on desc);

-- Keep products.cost_price / rrp_price on the latest purchase.
create or replace function public.sync_product_latest_purchase()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_product_ids uuid[];
  v_id uuid;
begin
  if tg_op = 'DELETE' then
    v_product_ids := array[old.product_id];
  elsif tg_op = 'UPDATE' and new.product_id is distinct from old.product_id then
    v_product_ids := array[old.product_id, new.product_id];
  else
    v_product_ids := array[new.product_id];
  end if;

  foreach v_id in array v_product_ids loop
    update public.products p
       set cost_price = latest.unit_cost,
           rrp_price  = latest.unit_rrp
      from (select 1) dummy
      left join lateral (
        select pp.unit_cost, pp.unit_rrp
          from public.product_purchases pp
         where pp.product_id = v_id
         order by pp.purchased_on desc, pp.invoice_number desc
         limit 1
      ) latest on true
     where p.id = v_id;
  end loop;

  return null;
end;
$$;

drop trigger if exists product_purchases_sync_latest on public.product_purchases;
create trigger product_purchases_sync_latest
  after insert or update or delete on public.product_purchases
  for each row execute function public.sync_product_latest_purchase();

revoke all on function public.sync_product_latest_purchase() from public, anon, authenticated;

-- Security: shop owners only, never anon.
alter table public.product_purchases enable row level security;

-- Supabase default privileges also grant TRUNCATE/REFERENCES/TRIGGER; TRUNCATE bypasses RLS, so grant only DML.
revoke all on public.product_purchases from public, anon, authenticated;
grant select, insert, update, delete on public.product_purchases to authenticated;

drop policy if exists "Owners read own purchases" on public.product_purchases;
create policy "Owners read own purchases" on public.product_purchases
  for select to authenticated
  using (exists (select 1 from public.products p
                 where p.id = product_purchases.product_id and public.is_shop_owner(p.shop_id)));

drop policy if exists "Owners insert own purchases" on public.product_purchases;
create policy "Owners insert own purchases" on public.product_purchases
  for insert to authenticated
  with check (exists (select 1 from public.products p
                      where p.id = product_purchases.product_id and public.is_shop_owner(p.shop_id)));

drop policy if exists "Owners update own purchases" on public.product_purchases;
create policy "Owners update own purchases" on public.product_purchases
  for update to authenticated
  using (exists (select 1 from public.products p
                 where p.id = product_purchases.product_id and public.is_shop_owner(p.shop_id)))
  with check (exists (select 1 from public.products p
                      where p.id = product_purchases.product_id and public.is_shop_owner(p.shop_id)));

drop policy if exists "Owners delete own purchases" on public.product_purchases;
create policy "Owners delete own purchases" on public.product_purchases
  for delete to authenticated
  using (exists (select 1 from public.products p
                 where p.id = product_purchases.product_id and public.is_shop_owner(p.shop_id)));

commit;
