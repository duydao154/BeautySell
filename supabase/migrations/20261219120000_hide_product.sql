-- Hide a product from buyers: new products.status value 'hidden'.
--
-- 1. products_status_check accepts 'hidden'.
-- 2. products_public (the only public read path) leaves hidden products out.
-- 3. create_order only accepts 'available' products, so a hidden product left
--    in a cart (or sent straight to the RPC) raises product_unavailable.
-- 4. fulfil_order keeps 'hidden' instead of recomputing status from stock.
--    cancel_order / expire_stale_orders only flip sold_out -> available, so
--    they already leave 'hidden' alone.
-- Signatures, security definer, search_path and grants are unchanged.

alter table public.products drop constraint products_status_check;
alter table public.products add constraint products_status_check
  check (status = any (array['available'::text, 'sold_out'::text, 'hidden'::text]));

create or replace view public.products_public as
 select p.id,
    p.shop_id,
    p.name,
    p.description,
    p.price,
    p.image_url,
    p.external_link,
    p.status,
    p.created_at,
    p.category_id,
    c.name as category_name,
    s.name as shop_name,
    s.slug as shop_slug
   from ((public.products p
     join public.shops s on ((s.id = p.shop_id)))
     left join public.categories c on ((c.id = p.category_id)))
  where p.status <> 'hidden';

create or replace function public.create_order(p_shop_id uuid, p_channel text, p_items jsonb, p_contact_value text, p_customer_name text)
returns text
language plpgsql
security definer
set search_path to ''
as $_$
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

    -- Lock the row and read current stock numbers (sold_out and hidden are not orderable)
    select quantity, reserved_quantity, price
    into v_available_qty, v_free_qty, v_price
    from public.products
    where id = v_product_id
      and shop_id = p_shop_id
      and status = 'available'
    for update;

    -- Product not found, sold out or hidden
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
$_$;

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
      status = case
        -- Hidden stays hidden: only the owner unhides a product
        when status = 'hidden' then 'hidden'
        -- Flip sold_out if real stock hits zero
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
