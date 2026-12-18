-- Fix: releasing a reservation must never push products.reserved_quantity below 0.
--
-- Some pending orders never reserved stock (reserved_quantity = 0 while their
-- order_items exist). Subtracting their quantity violated the
-- reserved_not_negative check, which rolled back the whole hourly
-- expire-stale-orders cron run: it failed every hour from 2026-07-03 on and
-- left stale orders stuck as 'pending'.
--
-- All three release paths (expire, cancel, fulfil) now clamp with greatest(.., 0).
-- Signatures, security definer, search_path and grants are unchanged.

create or replace function public.expire_stale_orders()
returns integer
language plpgsql
security definer
set search_path to ''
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
    -- Release each reservation (clamped: some orders never reserved stock)
    for v_item in
      select oi.product_id, oi.quantity
      from public.order_items oi
      where oi.order_id = v_order.id
    loop
      update public.products
      set
        reserved_quantity = greatest(reserved_quantity - v_item.quantity, 0),
        status = case
          when status = 'sold_out'
            and (quantity - greatest(reserved_quantity - v_item.quantity, 0)) > 0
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

create or replace function public.cancel_order(p_order_id uuid)
returns void
language plpgsql
security definer
set search_path to ''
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

  -- Release the reservation for each item (clamped at 0)
  for v_item in
    select oi.product_id, oi.quantity
    from public.order_items oi
    where oi.order_id = p_order_id
  loop
    update public.products
    set
      reserved_quantity = greatest(reserved_quantity - v_item.quantity, 0),
      -- Restore to available if free stock opens up again
      status = case
        when status = 'sold_out'
          and (quantity - greatest(reserved_quantity - v_item.quantity, 0)) > 0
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
set search_path to ''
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
      reserved_quantity = greatest(reserved_quantity - v_item.quantity, 0),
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

-- Keep the hourly job, with a schema-qualified command.
select cron.schedule('expire-stale-orders', '0 * * * *', 'select public.expire_stale_orders()');
