--
-- PostgreSQL database dump
--

\restrict CaWpgkCgtTrrTgGOyuA6LNpQXah8SzQ2y3zTIdAqrosEgOxjbnvg4zOwAmOYF73

-- Dumped from database version 17.6
-- Dumped by pg_dump version 17.12 (Debian 17.12-1.pgdg13+1)

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: public; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA public;


--
-- Name: SCHEMA public; Type: COMMENT; Schema: -; Owner: -
--

COMMENT ON SCHEMA public IS 'standard public schema';


--
-- Name: USER_ROLE; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."USER_ROLE" AS ENUM (
    'Admin',
    'User'
);


--
-- Name: ai_sales_summary(timestamp with time zone, timestamp with time zone); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.ai_sales_summary(p_from timestamp with time zone, p_to timestamp with time zone) RETURNS jsonb
    LANGUAGE sql STABLE
    SET search_path TO ''
    AS $$
  with items as (
    select
      o.id as order_id,
      oi.product_id,
      p.name as product_name,
      oi.quantity,
      oi.quantity * oi.price_at_purchase as revenue
    from public.orders o
    join public.order_items oi on oi.order_id = o.id
    left join public.products p on p.id = oi.product_id
    where o.status = 'fulfilled'
      and coalesce(o.fulfilled_at, o.created_at) >= p_from
      and coalesce(o.fulfilled_at, o.created_at) < p_to
  ),
  top as (
    select
      coalesce(product_name, '(deleted product)') as product_name,
      sum(quantity)::integer as quantity,
      sum(revenue) as revenue
    from items
    group by product_id, product_name
    order by sum(revenue) desc
    limit 10
  )
  select jsonb_build_object(
    'orderCount', (select count(distinct order_id) from items),
    'revenue', coalesce((select sum(revenue) from items), 0),
    'topProducts', coalesce(
      (select jsonb_agg(
         jsonb_build_object('productName', product_name, 'quantity', quantity, 'revenue', revenue)
         order by revenue desc)
       from top),
      '[]'::jsonb
    )
  );
$$;


--
-- Name: cancel_order(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cancel_order(p_order_id uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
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


--
-- Name: create_order(uuid, text, jsonb, text, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.create_order(p_shop_id uuid, p_channel text, p_items jsonb, p_contact_value text, p_customer_name text) RETURNS text
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $_$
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


--
-- Name: expire_stale_orders(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.expire_stale_orders() RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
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


--
-- Name: fulfil_order(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.fulfil_order(p_order_id uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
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


--
-- Name: is_shop_owner(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.is_shop_owner(check_shop_id uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select exists (
    select 1 from public.shops
    where id = check_shop_id and owner_id = (select auth.uid())
  );
$$;


--
-- Name: notify_order_created(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.notify_order_created() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_key text;
begin
  select decrypted_secret into v_key
  from vault.decrypted_secrets
  where name = 'send_mail_service_key';

  -- Never block order creation because the mail hook is not configured.
  if v_key is null then
    raise warning 'notify_order_created: vault secret send_mail_service_key missing, email skipped';
    return new;
  end if;

  perform net.http_post(
    url := 'https://oyhcgukyttereyhspput.supabase.co/functions/v1/send_mail',
    -- Works with a secret key (sb_secret_...) or a legacy service_role JWT;
    -- the Edge Functions verify_jwt check accepts either on both headers.
    headers := jsonb_build_object(
      'Content-type', 'application/json',
      'apikey', v_key,
      'Authorization', 'Bearer ' || v_key
    ),
    body := jsonb_build_object(
      'type', 'INSERT',
      'table', tg_table_name,
      'schema', tg_table_schema,
      'record', to_jsonb(new),
      'old_record', null
    ),
    timeout_milliseconds := 5000
  );

  return new;
end;
$$;


--
-- Name: sync_product_latest_purchase(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.sync_product_latest_purchase() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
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


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: categories; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.categories (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    shop_id uuid NOT NULL,
    name text NOT NULL,
    created_at timestamp with time zone DEFAULT now()
);


--
-- Name: order_items; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.order_items (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    order_id uuid,
    product_id uuid,
    quantity integer NOT NULL,
    price_at_purchase numeric NOT NULL
);


--
-- Name: orders; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.orders (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    shop_id uuid NOT NULL,
    order_reference text NOT NULL,
    channel text NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now(),
    contact_value text,
    customer_name text,
    fulfilled_at timestamp with time zone,
    expires_at timestamp with time zone DEFAULT (now() + '48:00:00'::interval),
    CONSTRAINT orders_channel_check CHECK ((channel = ANY (ARRAY['whatsapp'::text, 'facebook'::text]))),
    CONSTRAINT orders_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'fulfilled'::text, 'cancelled'::text, 'expired'::text])))
);


--
-- Name: product_purchases; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.product_purchases (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    product_id uuid NOT NULL,
    purchased_on date NOT NULL,
    invoice_number text NOT NULL,
    order_number text,
    quantity integer NOT NULL,
    unit_cost numeric(10,2) NOT NULL,
    unit_rrp numeric(10,2),
    discount_pct smallint,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT product_purchases_discount_pct_check CHECK (((discount_pct >= 0) AND (discount_pct <= 100))),
    CONSTRAINT product_purchases_quantity_check CHECK ((quantity > 0)),
    CONSTRAINT product_purchases_unit_cost_check CHECK ((unit_cost >= (0)::numeric)),
    CONSTRAINT product_purchases_unit_rrp_check CHECK ((unit_rrp >= (0)::numeric))
);


--
-- Name: products; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.products (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    shop_id uuid NOT NULL,
    name text NOT NULL,
    description text,
    price numeric NOT NULL,
    image_url text,
    external_link text,
    quantity integer DEFAULT 0 NOT NULL,
    status text DEFAULT 'available'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    category_id uuid,
    reserved_quantity integer DEFAULT 0 NOT NULL,
    ean text,
    cost_price numeric(10,2),
    rrp_price numeric(10,2),
    CONSTRAINT products_cost_price_not_negative CHECK ((cost_price >= (0)::numeric)),
    CONSTRAINT products_ean_format CHECK ((ean ~ '^[0-9]{8,14}$'::text)),
    CONSTRAINT products_rrp_price_not_negative CHECK ((rrp_price >= (0)::numeric)),
    CONSTRAINT products_status_check CHECK ((status = ANY (ARRAY['available'::text, 'sold_out'::text, 'hidden'::text]))),
    CONSTRAINT reserved_not_exceed_quantity CHECK ((reserved_quantity <= quantity)),
    CONSTRAINT reserved_not_negative CHECK ((reserved_quantity >= 0))
);


--
-- Name: shops; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.shops (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    owner_id uuid NOT NULL,
    name text NOT NULL,
    slug text NOT NULL,
    whatsapp_number text,
    facebook_page_username text,
    created_at timestamp with time zone DEFAULT now(),
    notification_email text
);


--
-- Name: products_public; Type: VIEW; Schema: public; Owner: -
--

CREATE VIEW public.products_public AS
 SELECT p.id,
    p.shop_id,
    p.name,
    p.description,
    p.price,
    p.image_url,
    p.external_link,
    p.status,
    p.created_at,
    p.category_id,
    c.name AS category_name,
    s.name AS shop_name,
    s.slug AS shop_slug
   FROM ((public.products p
     JOIN public.shops s ON ((s.id = p.shop_id)))
     LEFT JOIN public.categories c ON ((c.id = p.category_id)))
  WHERE (p.status <> 'hidden'::text);


--
-- Name: categories categories_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.categories
    ADD CONSTRAINT categories_pkey PRIMARY KEY (id);


--
-- Name: categories categories_shop_id_name_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.categories
    ADD CONSTRAINT categories_shop_id_name_key UNIQUE (shop_id, name);


--
-- Name: order_items order_items_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_items
    ADD CONSTRAINT order_items_pkey PRIMARY KEY (id);


--
-- Name: orders orders_order_reference_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT orders_order_reference_key UNIQUE (order_reference);


--
-- Name: orders orders_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT orders_pkey PRIMARY KEY (id);


--
-- Name: product_purchases product_purchases_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_purchases
    ADD CONSTRAINT product_purchases_pkey PRIMARY KEY (id);


--
-- Name: product_purchases product_purchases_product_invoice_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_purchases
    ADD CONSTRAINT product_purchases_product_invoice_key UNIQUE (product_id, invoice_number);


--
-- Name: products products_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.products
    ADD CONSTRAINT products_pkey PRIMARY KEY (id);


--
-- Name: products products_shop_id_name_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.products
    ADD CONSTRAINT products_shop_id_name_unique UNIQUE (shop_id, name);


--
-- Name: shops shops_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.shops
    ADD CONSTRAINT shops_pkey PRIMARY KEY (id);


--
-- Name: shops shops_slug_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.shops
    ADD CONSTRAINT shops_slug_key UNIQUE (slug);


--
-- Name: order_items_order_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX order_items_order_id_idx ON public.order_items USING btree (order_id);


--
-- Name: order_items_product_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX order_items_product_id_idx ON public.order_items USING btree (product_id);


--
-- Name: orders_pending_expires_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX orders_pending_expires_at_idx ON public.orders USING btree (expires_at) WHERE (status = 'pending'::text);


--
-- Name: orders_shop_id_created_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX orders_shop_id_created_at_idx ON public.orders USING btree (shop_id, created_at DESC);


--
-- Name: product_purchases_product_date_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX product_purchases_product_date_idx ON public.product_purchases USING btree (product_id, purchased_on DESC);


--
-- Name: products_category_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX products_category_id_idx ON public.products USING btree (category_id);


--
-- Name: products_shop_id_ean_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX products_shop_id_ean_key ON public.products USING btree (shop_id, ean) WHERE (ean IS NOT NULL);


--
-- Name: orders notify_order_created; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER notify_order_created AFTER INSERT ON public.orders FOR EACH ROW EXECUTE FUNCTION public.notify_order_created();


--
-- Name: product_purchases product_purchases_sync_latest; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER product_purchases_sync_latest AFTER INSERT OR DELETE OR UPDATE ON public.product_purchases FOR EACH ROW EXECUTE FUNCTION public.sync_product_latest_purchase();


--
-- Name: categories categories_shop_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.categories
    ADD CONSTRAINT categories_shop_id_fkey FOREIGN KEY (shop_id) REFERENCES public.shops(id) ON DELETE CASCADE;


--
-- Name: order_items order_items_order_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_items
    ADD CONSTRAINT order_items_order_id_fkey FOREIGN KEY (order_id) REFERENCES public.orders(id) ON DELETE CASCADE;


--
-- Name: order_items order_items_product_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_items
    ADD CONSTRAINT order_items_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.products(id);


--
-- Name: orders orders_shop_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT orders_shop_id_fkey FOREIGN KEY (shop_id) REFERENCES public.shops(id);


--
-- Name: product_purchases product_purchases_product_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_purchases
    ADD CONSTRAINT product_purchases_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE CASCADE;


--
-- Name: products products_category_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.products
    ADD CONSTRAINT products_category_id_fkey FOREIGN KEY (category_id) REFERENCES public.categories(id) ON DELETE SET NULL;


--
-- Name: products products_shop_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.products
    ADD CONSTRAINT products_shop_id_fkey FOREIGN KEY (shop_id) REFERENCES public.shops(id) ON DELETE CASCADE;


--
-- Name: shops shops_owner_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.shops
    ADD CONSTRAINT shops_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: shops Anyone can view shops; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Anyone can view shops" ON public.shops FOR SELECT USING (true);


--
-- Name: categories Owners can delete own categories; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Owners can delete own categories" ON public.categories FOR DELETE USING (public.is_shop_owner(shop_id));


--
-- Name: products Owners can delete own products; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Owners can delete own products" ON public.products FOR DELETE USING (public.is_shop_owner(shop_id));


--
-- Name: shops Owners can delete their shop; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Owners can delete their shop" ON public.shops FOR DELETE USING ((owner_id = auth.uid()));


--
-- Name: categories Owners can insert own categories; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Owners can insert own categories" ON public.categories FOR INSERT WITH CHECK (public.is_shop_owner(shop_id));


--
-- Name: products Owners can insert own products; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Owners can insert own products" ON public.products FOR INSERT WITH CHECK (public.is_shop_owner(shop_id));


--
-- Name: categories Owners can select own categories; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Owners can select own categories" ON public.categories FOR SELECT USING (public.is_shop_owner(shop_id));


--
-- Name: products Owners can select own products; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Owners can select own products" ON public.products FOR SELECT USING (public.is_shop_owner(shop_id));


--
-- Name: categories Owners can update own categories; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Owners can update own categories" ON public.categories FOR UPDATE USING (public.is_shop_owner(shop_id)) WITH CHECK (public.is_shop_owner(shop_id));


--
-- Name: products Owners can update own products; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Owners can update own products" ON public.products FOR UPDATE USING (public.is_shop_owner(shop_id)) WITH CHECK (public.is_shop_owner(shop_id));


--
-- Name: shops Owners can update their shop; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Owners can update their shop" ON public.shops FOR UPDATE USING ((owner_id = auth.uid())) WITH CHECK ((owner_id = auth.uid()));


--
-- Name: orders Owners can update their shop orders; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Owners can update their shop orders" ON public.orders FOR UPDATE USING (public.is_shop_owner(shop_id)) WITH CHECK (public.is_shop_owner(shop_id));


--
-- Name: order_items Owners can view their order items; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Owners can view their order items" ON public.order_items FOR SELECT USING ((EXISTS ( SELECT 1
   FROM public.orders o
  WHERE ((o.id = order_items.order_id) AND public.is_shop_owner(o.shop_id)))));


--
-- Name: orders Owners can view their shop orders; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Owners can view their shop orders" ON public.orders FOR SELECT USING (public.is_shop_owner(shop_id));


--
-- Name: product_purchases Owners delete own purchases; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Owners delete own purchases" ON public.product_purchases FOR DELETE TO authenticated USING ((EXISTS ( SELECT 1
   FROM public.products p
  WHERE ((p.id = product_purchases.product_id) AND public.is_shop_owner(p.shop_id)))));


--
-- Name: product_purchases Owners insert own purchases; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Owners insert own purchases" ON public.product_purchases FOR INSERT TO authenticated WITH CHECK ((EXISTS ( SELECT 1
   FROM public.products p
  WHERE ((p.id = product_purchases.product_id) AND public.is_shop_owner(p.shop_id)))));


--
-- Name: product_purchases Owners read own purchases; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Owners read own purchases" ON public.product_purchases FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
   FROM public.products p
  WHERE ((p.id = product_purchases.product_id) AND public.is_shop_owner(p.shop_id)))));


--
-- Name: product_purchases Owners update own purchases; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Owners update own purchases" ON public.product_purchases FOR UPDATE TO authenticated USING ((EXISTS ( SELECT 1
   FROM public.products p
  WHERE ((p.id = product_purchases.product_id) AND public.is_shop_owner(p.shop_id))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM public.products p
  WHERE ((p.id = product_purchases.product_id) AND public.is_shop_owner(p.shop_id)))));


--
-- Name: shops Users can create their own shop; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can create their own shop" ON public.shops FOR INSERT TO authenticated WITH CHECK ((owner_id = auth.uid()));


--
-- Name: categories; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;

--
-- Name: order_items; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;

--
-- Name: orders; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;

--
-- Name: product_purchases; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.product_purchases ENABLE ROW LEVEL SECURITY;

--
-- Name: products; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;

--
-- Name: shops; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.shops ENABLE ROW LEVEL SECURITY;

--
-- PostgreSQL database dump complete
--

\unrestrict CaWpgkCgtTrrTgGOyuA6LNpQXah8SzQ2y3zTIdAqrosEgOxjbnvg4zOwAmOYF73

