-- AI admin assistant: sales summary for the `sales_summary` tool.
--
-- security invoker (NOT definer): runs with the caller's rights, so RLS on
-- orders / order_items / products still limits an owner to their own shop.
-- Counts fulfilled orders whose fulfilled_at (or created_at for older rows
-- without it) falls in [p_from, p_to). Prices are stored in EUR.

create or replace function public.ai_sales_summary(p_from timestamptz, p_to timestamptz)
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

revoke execute on function public.ai_sales_summary(timestamptz, timestamptz) from public, anon;
grant execute on function public.ai_sales_summary(timestamptz, timestamptz) to authenticated;
