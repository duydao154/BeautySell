-- Outside (offline) sales: the owner records a sale made outside the app.
--
-- 1. orders.channel accepts 'offline'.
-- 2. The new-order email trigger skips offline orders.
-- 3. create_offline_order: validates, locks products, checks free stock
--    (quantity - reserved_quantity), saves a fulfilled order with the owner's
--    prices and takes the units off stock, in one transaction.
-- 4. cancel_offline_order: puts the units back and marks the sale cancelled.

begin;

alter table public.orders drop constraint if exists orders_channel_check;
alter table public.orders add constraint orders_channel_check
  check (channel = any (array['whatsapp'::text, 'facebook'::text, 'offline'::text]));

drop trigger if exists notify_order_created on public.orders;
create trigger notify_order_created after insert on public.orders
  for each row when (new.channel <> 'offline') execute function public.notify_order_created();

create or replace function public.create_offline_order(
  p_shop_id uuid,
  p_sold_on date,
  p_customer_name text,
  p_items jsonb,
  p_time_zone text default 'UTC'
)
returns text
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_order_id uuid;
  v_order_reference text;
  v_item jsonb;
  v_price numeric;
  v_line record;
  v_quantity integer;
  v_reserved integer;
  v_today date;
begin
  if p_shop_id is null or not public.is_shop_owner(p_shop_id) then
    raise exception 'shop_not_found';
  end if;

  -- "Today" is the owner's day (IANA zone from the browser), not the database's UTC day.
  if p_time_zone is null
    or not exists (select 1 from pg_catalog.pg_timezone_names where name = p_time_zone) then
    raise exception 'invalid_sale_date';
  end if;
  v_today := (now() at time zone p_time_zone)::date;

  if p_sold_on is null or p_sold_on > v_today then
    raise exception 'invalid_sale_date';
  end if;

  -- Items: non-empty array of { product_id uuid, quantity > 0, price >= 0 with max 2 decimals }
  if p_items is null
    or jsonb_typeof(p_items) <> 'array'
    or jsonb_array_length(p_items) = 0 then
    raise exception 'invalid_items';
  end if;

  for v_item in select * from jsonb_array_elements(p_items)
  loop
    if jsonb_typeof(v_item) <> 'object'
      or coalesce(v_item->>'product_id', '') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      or coalesce(v_item->>'quantity', '') !~ '^[0-9]{1,9}$'
      or (v_item->>'quantity')::integer <= 0
      or jsonb_typeof(v_item->'price') is distinct from 'number' then
      raise exception 'invalid_items';
    end if;

    v_price := (v_item->>'price')::numeric;
    if v_price < 0 or v_price <> round(v_price, 2) then
      raise exception 'invalid_items';
    end if;
  end loop;

  if (select count(distinct lower(e->>'product_id')) from jsonb_array_elements(p_items) e)
     <> jsonb_array_length(p_items) then
    raise exception 'invalid_items';
  end if;

  v_order_reference := 'OS' || upper(substr(md5(random()::text), 1, 6));

  insert into public.orders
    (shop_id, order_reference, channel, status, customer_name, contact_value, expires_at, fulfilled_at)
  values (
    p_shop_id,
    v_order_reference,
    'offline',
    'fulfilled',
    nullif(trim(p_customer_name), ''),
    null,
    null,
    case when p_sold_on = v_today then now() else (p_sold_on + time '12:00') at time zone p_time_zone end
  )
  returning id into v_order_id;

  -- Lock products in id order so concurrent sales can't deadlock.
  for v_line in
    select (e->>'product_id')::uuid as product_id,
           (e->>'quantity')::integer as quantity,
           (e->>'price')::numeric as price
    from jsonb_array_elements(p_items) e
    order by (e->>'product_id')::uuid
  loop
    select quantity, reserved_quantity
    into v_quantity, v_reserved
    from public.products
    where id = v_line.product_id
      and shop_id = p_shop_id
    for update;

    if v_quantity is null then
      raise exception 'product_not_found:%', v_line.product_id;
    end if;

    if v_quantity - v_reserved < v_line.quantity then
      raise exception 'sale_exceeds_free_stock:%', v_line.product_id;
    end if;

    insert into public.order_items (order_id, product_id, quantity, price_at_purchase)
    values (v_order_id, v_line.product_id, v_line.quantity, v_line.price);

    update public.products
    set
      quantity = quantity - v_line.quantity,
      status = case
        when status = 'hidden' then 'hidden'
        when quantity - v_line.quantity - reserved_quantity <= 0 then 'sold_out'
        else status
      end,
      updated_at = now()
    where id = v_line.product_id;
  end loop;

  return v_order_reference;
end;
$$;

create or replace function public.cancel_offline_order(p_order_id uuid)
returns void
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_item record;
  v_found uuid;
begin
  select id into v_found
  from public.orders
  where id = p_order_id
    and channel = 'offline'
    and status = 'fulfilled'
    and public.is_shop_owner(shop_id)
  for update;

  if v_found is null then
    raise exception 'order_not_found';
  end if;

  for v_item in
    select oi.product_id, oi.quantity
    from public.order_items oi
    where oi.order_id = p_order_id
    order by oi.product_id
  loop
    update public.products
    set
      quantity = quantity + v_item.quantity,
      status = case
        when status = 'sold_out' and quantity + v_item.quantity - reserved_quantity > 0 then 'available'
        else status
      end,
      updated_at = now()
    where id = v_item.product_id;
  end loop;

  update public.orders set status = 'cancelled' where id = p_order_id;
end;
$$;

revoke execute on function public.create_offline_order(uuid, date, text, jsonb, text) from public, anon;
revoke execute on function public.cancel_offline_order(uuid) from public, anon;
grant execute on function public.create_offline_order(uuid, date, text, jsonb, text) to authenticated;
grant execute on function public.cancel_offline_order(uuid) to authenticated;

commit;
