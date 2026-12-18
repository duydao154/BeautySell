-- Security hardening for orders, shops and the order RPCs.
--
-- 1. Orders can only be created through create_order (no direct anon inserts).
-- 2. create_order validates channel, items and quantities.
-- 3. SECURITY DEFINER functions get a fixed, empty search_path.
-- 4. Function EXECUTE is limited to the roles that need it.
-- 5. expire_stale_orders only touches the caller's shops (pg_cron still expires all).
-- 6. shops.notification_email / owner_id are no longer readable by anon.
-- 7. Missing foreign-key / lookup indexes.

begin;

-- ---------------------------------------------------------------------------
-- 1. Remove open INSERT policies. create_order is SECURITY DEFINER and keeps
--    working; the frontend only creates orders via that RPC.
-- ---------------------------------------------------------------------------
drop policy if exists "Anyone can create an order" on public.orders;
drop policy if exists "Anyone can create order items" on public.order_items;

-- ---------------------------------------------------------------------------
-- 2 + 3. Functions: validation, schema-qualified names, empty search_path.
-- ---------------------------------------------------------------------------
create or replace function public.is_shop_owner(check_shop_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.shops
    where id = check_shop_id and owner_id = (select auth.uid())
  );
$$;

create or replace function public.create_order(
  p_shop_id uuid,
  p_channel text,
  p_items jsonb,
  p_contact_value text,
  p_customer_name text
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order_id uuid;
  v_order_reference text;
  v_item jsonb;
  v_product_id uuid;
  v_requested_qty integer;
  v_available_qty integer;
  v_free_qty integer;
  v_price numeric;
begin
  -- Validate contact and name
  if p_contact_value is null or trim(p_contact_value) = '' then
    raise exception 'contact_value_required';
  end if;
  if p_customer_name is null or trim(p_customer_name) = '' then
    raise exception 'customer_name_required';
  end if;

  if p_channel is null or p_channel not in ('whatsapp', 'facebook') then
    raise exception 'invalid_channel';
  end if;

  -- Items must be a non-empty array of { product_id, quantity > 0 }
  if p_items is null
    or jsonb_typeof(p_items) <> 'array'
    or jsonb_array_length(p_items) = 0 then
    raise exception 'invalid_items';
  end if;

  for v_item in select * from jsonb_array_elements(p_items)
  loop
    if jsonb_typeof(v_item) <> 'object'
      or coalesce(v_item->>'product_id', '') = ''
      or coalesce(v_item->>'quantity', '') !~ '^[0-9]+$'
      or (v_item->>'quantity')::integer <= 0 then
      raise exception 'invalid_items';
    end if;
  end loop;

  -- Generate order reference
  v_order_reference := upper(substr(md5(random()::text), 1, 8));

  -- Create the order row
  insert into public.orders (shop_id, order_reference, channel, status, contact_value, customer_name)
  values (p_shop_id, v_order_reference, p_channel, 'pending', p_contact_value, p_customer_name)
  returning id into v_order_id;

  -- Process each item
  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_product_id := (v_item->>'product_id')::uuid;
    v_requested_qty := (v_item->>'quantity')::integer;

    -- Lock the row and read current stock numbers
    select quantity, reserved_quantity, price
    into v_available_qty, v_free_qty, v_price
    from public.products
    where id = v_product_id
      and shop_id = p_shop_id
      and status != 'sold_out'
    for update;

    -- Product not found or already sold out
    if v_available_qty is null then
      raise exception 'product_unavailable:%', v_product_id;
    end if;

    -- Check free stock (quantity minus already reserved)
    if (v_available_qty - v_free_qty) < v_requested_qty then
      raise exception 'insufficient_stock:%', v_product_id;
    end if;

    -- Save the order item
    insert into public.order_items (order_id, product_id, quantity, price_at_purchase)
    values (v_order_id, v_product_id, v_requested_qty, v_price);

    -- Reserve the stock (do NOT touch quantity yet)
    update public.products
    set
      reserved_quantity = reserved_quantity + v_requested_qty,
      -- Flip to sold_out if nothing free remains after this reservation
      status = case
        when (quantity - (reserved_quantity + v_requested_qty)) <= 0 then 'sold_out'
        else status
      end,
      updated_at = now()
    where id = v_product_id;
  end loop;

  return v_order_reference;
end;
$$;

create or replace function public.cancel_order(p_order_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_item record;
  v_shop_id uuid;
begin
  -- Verify the order exists, is pending, and belongs to this admin's shop
  select shop_id into v_shop_id
  from public.orders
  where id = p_order_id
    and status = 'pending'
    and public.is_shop_owner(shop_id);

  if v_shop_id is null then
    raise exception 'order_not_found_or_not_pending';
  end if;

  -- Release the reservation for each item
  for v_item in
    select oi.product_id, oi.quantity
    from public.order_items oi
    where oi.order_id = p_order_id
  loop
    update public.products
    set
      reserved_quantity = reserved_quantity - v_item.quantity,
      -- Restore to available if free stock opens up again
      status = case
        when status = 'sold_out'
          and (quantity - (reserved_quantity - v_item.quantity)) > 0
        then 'available'
        else status
      end,
      updated_at = now()
    where id = v_item.product_id;
  end loop;

  -- Mark the order cancelled
  update public.orders
  set status = 'cancelled'
  where id = p_order_id;
end;
$$;

create or replace function public.fulfil_order(p_order_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_item record;
  v_shop_id uuid;
begin
  -- Verify the order exists, is pending, and belongs to this admin's shop
  select shop_id into v_shop_id
  from public.orders
  where id = p_order_id
    and status = 'pending'
    and public.is_shop_owner(shop_id);

  if v_shop_id is null then
    raise exception 'order_not_found_or_not_pending';
  end if;

  -- Process each item
  for v_item in
    select oi.product_id, oi.quantity
    from public.order_items oi
    where oi.order_id = p_order_id
  loop
    update public.products
    set
      quantity          = quantity - v_item.quantity,
      reserved_quantity = reserved_quantity - v_item.quantity,
      -- Flip sold_out if real stock hits zero
      status = case
        when (quantity - v_item.quantity) <= 0 then 'sold_out'
        -- Restore available if stock remains and it was only sold_out due to reservations
        when (quantity - v_item.quantity) > 0 then 'available'
        else status
      end,
      updated_at = now()
    where id = v_item.product_id;
  end loop;

  -- Mark the order fulfilled
  update public.orders
  set status = 'fulfilled',
      fulfilled_at = now()
  where id = p_order_id;
end;
$$;

-- 5. Signed-in callers only expire their own shops' orders. The pg_cron job
--    runs without a JWT (auth.uid() is null) and still expires every shop.
create or replace function public.expire_stale_orders()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order record;
  v_item record;
  v_count integer := 0;
begin
  for v_order in
    select id from public.orders
    where status = 'pending'
      and expires_at < now()
      and ((select auth.uid()) is null or public.is_shop_owner(shop_id))
    for update skip locked
  loop
    -- Release each reservation
    for v_item in
      select oi.product_id, oi.quantity
      from public.order_items oi
      where oi.order_id = v_order.id
    loop
      update public.products
      set
        reserved_quantity = reserved_quantity - v_item.quantity,
        status = case
          when status = 'sold_out'
            and (quantity - (reserved_quantity - v_item.quantity)) > 0
          then 'available'
          else status
        end,
        updated_at = now()
      where id = v_item.product_id;
    end loop;

    update public.orders set status = 'expired' where id = v_order.id;
    v_count := v_count + 1;
  end loop;

  return v_count;
end;
$$;

-- ---------------------------------------------------------------------------
-- 4. EXECUTE grants. Postgres grants EXECUTE to PUBLIC by default and
--    Supabase also grants anon/authenticated explicitly, so revoke both.
--    is_shop_owner stays callable by anon because RLS policies call it.
-- ---------------------------------------------------------------------------
revoke execute on function public.create_order(uuid, text, jsonb, text, text) from public, anon, authenticated;
revoke execute on function public.cancel_order(uuid) from public, anon, authenticated;
revoke execute on function public.fulfil_order(uuid) from public, anon, authenticated;
revoke execute on function public.expire_stale_orders() from public, anon, authenticated;
revoke execute on function public.is_shop_owner(uuid) from public, anon, authenticated;

grant execute on function public.create_order(uuid, text, jsonb, text, text) to anon, authenticated;
grant execute on function public.cancel_order(uuid) to authenticated;
grant execute on function public.fulfil_order(uuid) to authenticated;
grant execute on function public.expire_stale_orders() to authenticated;
grant execute on function public.is_shop_owner(uuid) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 6. shops: RLS can't hide columns, so use column-level SELECT grants.
--    notification_email is only needed by the send_mail edge function
--    (service_role), owner_id only by signed-in owners.
-- ---------------------------------------------------------------------------
revoke select on public.shops from anon, authenticated;

grant select (id, name, slug, whatsapp_number, facebook_page_username, created_at)
  on public.shops to anon;
grant select (id, name, slug, whatsapp_number, facebook_page_username, created_at, owner_id)
  on public.shops to authenticated;

-- ---------------------------------------------------------------------------
-- 7. Indexes. products.shop_id and categories.shop_id are already covered by
--    their (shop_id, name) unique constraints.
-- ---------------------------------------------------------------------------
create index if not exists products_category_id_idx on public.products (category_id);
create index if not exists orders_shop_id_created_at_idx on public.orders (shop_id, created_at desc);
create index if not exists orders_pending_expires_at_idx on public.orders (expires_at) where status = 'pending';
create index if not exists order_items_order_id_idx on public.order_items (order_id);
create index if not exists order_items_product_id_idx on public.order_items (product_id);

-- Duplicate of reserved_not_exceed_quantity (same expression).
alter table public.products drop constraint if exists quantity_not_below_reserved;

commit;
