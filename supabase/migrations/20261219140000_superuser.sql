-- Superuser role.
--
-- 1. public.superusers: who is a superuser. Only service_role (SQL editor) writes it.
-- 2. is_superuser(); is_shop_owner() now also returns true for a superuser, so every
--    RLS policy and RPC built on it (products, categories, orders, order_items,
--    product_purchases, cancel_order, fulfil_order, expire_stale_orders) covers all shops.
-- 3. shops: no anon reads (the storefront uses get_public_shop(slug) instead);
--    signed-in users see only shops they manage; only a superuser creates / deletes
--    shops or changes owner_id.
-- 4. Guard trigger: a superuser cannot own a shop; one owner owns at most one shop.
-- 5. Superuser helpers: superuser_list_shops(), superuser_user_id_by_email().
-- 6. ai_sales_summary takes the shop id (a superuser would otherwise sum every shop).
--
-- Storage policies for product images are in 20261219140100_superuser_storage.sql.
--
-- Make someone a superuser (SQL editor; the account must exist and own no shop):
--   insert into public.superusers (user_id)
--   select id from auth.users where email = '<email>';

begin;

-- ---------------------------------------------------------------------------
-- 1. superusers
-- ---------------------------------------------------------------------------
create table if not exists public.superusers (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.superusers enable row level security;
-- No policies: anon / authenticated can never read or write it.
revoke all on public.superusers from anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. is_superuser / is_shop_owner
-- ---------------------------------------------------------------------------
create or replace function public.is_superuser()
returns boolean
language sql
stable
security definer
set search_path to ''
as $$
  select exists (
    select 1 from public.superusers where user_id = (select auth.uid())
  );
$$;

revoke execute on function public.is_superuser() from public, anon;
grant execute on function public.is_superuser() to authenticated;

-- "Can manage this shop": its owner, or any superuser.
create or replace function public.is_shop_owner(check_shop_id uuid)
returns boolean
language sql
stable
security definer
set search_path to ''
as $$
  select exists (
    select 1 from public.shops
    where id = check_shop_id and owner_id = (select auth.uid())
  ) or public.is_superuser();
$$;

-- ---------------------------------------------------------------------------
-- 3. shops policies and grants
-- ---------------------------------------------------------------------------
drop policy if exists "Anyone can view shops" on public.shops;
drop policy if exists "Users can create their own shop" on public.shops;
drop policy if exists "Owners can update their shop" on public.shops;
drop policy if exists "Owners can delete their shop" on public.shops;
drop policy if exists "Managers read shops" on public.shops;
drop policy if exists "Superusers create shops" on public.shops;
drop policy if exists "Managers update shops" on public.shops;
drop policy if exists "Superusers delete shops" on public.shops;

revoke select on public.shops from anon;

create policy "Managers read shops" on public.shops
  for select to authenticated
  using (public.is_shop_owner(id));

create policy "Superusers create shops" on public.shops
  for insert to authenticated
  with check (public.is_superuser());

-- WITH CHECK must read owner_id from the new row: is_shop_owner(id) would read
-- the table as it was before the update and let an owner hand the shop away.
create policy "Managers update shops" on public.shops
  for update to authenticated
  using (public.is_shop_owner(id))
  with check (owner_id = (select auth.uid()) or public.is_superuser());

create policy "Superusers delete shops" on public.shops
  for delete to authenticated
  using (public.is_superuser());

-- Storefront lookup: one shop by slug, public fields only. No listing.
create or replace function public.get_public_shop(p_slug text)
returns table (id uuid, name text, slug text, whatsapp_number text, facebook_page_username text)
language sql
stable
security definer
set search_path to ''
as $$
  select s.id, s.name, s.slug, s.whatsapp_number, s.facebook_page_username
  from public.shops s
  where s.slug = p_slug;
$$;

revoke execute on function public.get_public_shop(text) from public;
grant execute on function public.get_public_shop(text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 4. Ownership guards
-- ---------------------------------------------------------------------------
create or replace function public.shops_owner_guard()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
begin
  if exists (select 1 from public.superusers where user_id = new.owner_id) then
    raise exception 'owner_is_superuser: a superuser cannot own a shop';
  end if;

  if exists (select 1 from public.shops where owner_id = new.owner_id and id <> new.id) then
    raise exception 'owner_has_shop: this user already owns a shop';
  end if;

  return new;
end;
$$;

drop trigger if exists shops_owner_guard on public.shops;
create trigger shops_owner_guard
  before insert or update of owner_id on public.shops
  for each row execute function public.shops_owner_guard();

create or replace function public.superusers_not_owner()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
begin
  if exists (select 1 from public.shops where owner_id = new.user_id) then
    raise exception 'owner_is_superuser: this user owns a shop and cannot be a superuser';
  end if;
  return new;
end;
$$;

drop trigger if exists superusers_not_owner on public.superusers;
create trigger superusers_not_owner
  before insert or update of user_id on public.superusers
  for each row execute function public.superusers_not_owner();

revoke execute on function public.shops_owner_guard() from public, anon, authenticated;
revoke execute on function public.superusers_not_owner() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 5. Superuser helpers
-- ---------------------------------------------------------------------------
create or replace function public.superuser_list_shops()
returns table (
  id uuid,
  name text,
  slug text,
  whatsapp_number text,
  facebook_page_username text,
  owner_id uuid,
  owner_email text,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path to ''
as $$
begin
  if not public.is_superuser() then
    raise exception 'not_superuser';
  end if;

  return query
    select s.id, s.name, s.slug, s.whatsapp_number, s.facebook_page_username,
           s.owner_id, u.email::text, s.created_at
    from public.shops s
    left join auth.users u on u.id = s.owner_id
    order by s.name;
end;
$$;

create or replace function public.superuser_user_id_by_email(p_email text)
returns uuid
language plpgsql
stable
security definer
set search_path to ''
as $$
declare
  v_id uuid;
begin
  if not public.is_superuser() then
    raise exception 'not_superuser';
  end if;

  select id into v_id from auth.users where lower(email) = lower(trim(p_email));
  if v_id is null then
    raise exception 'user_not_found';
  end if;

  return v_id;
end;
$$;

revoke execute on function public.superuser_list_shops() from public, anon;
revoke execute on function public.superuser_user_id_by_email(text) from public, anon;
grant execute on function public.superuser_list_shops() to authenticated;
grant execute on function public.superuser_user_id_by_email(text) to authenticated;

-- ---------------------------------------------------------------------------
-- 6. ai_sales_summary scoped to one shop
-- ---------------------------------------------------------------------------
drop function if exists public.ai_sales_summary(timestamptz, timestamptz);

-- security invoker: RLS still decides whether the caller may see this shop.
create or replace function public.ai_sales_summary(p_shop_id uuid, p_from timestamptz, p_to timestamptz)
returns jsonb
language sql
stable
security invoker
set search_path to ''
as $$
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
    where o.shop_id = p_shop_id
      and o.status = 'fulfilled'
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

revoke execute on function public.ai_sales_summary(uuid, timestamptz, timestamptz) from public, anon;
grant execute on function public.ai_sales_summary(uuid, timestamptz, timestamptz) to authenticated;

commit;
