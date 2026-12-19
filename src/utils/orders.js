import { supabase, unwrap } from '@/utils/supabaseClient'

export async function fetchAdminOrders(shopId) {
  const data = unwrap(
    await supabase
      .from('orders')
      .select('*, order_items(quantity, price_at_purchase, products(name, image_url))')
      .eq('shop_id', shopId)
      .order('created_at', { ascending: false }),
  )

  return data ?? []
}

// Fulfilled orders dated (fulfilled_at, else created_at) on or after `from`, for revenue charts.
export async function fetchFulfilledOrders(shopId, from) {
  const iso = from.toISOString()
  const data = unwrap(
    await supabase
      .from('orders')
      .select('fulfilled_at, created_at, order_items(quantity, price_at_purchase)')
      .eq('shop_id', shopId)
      .eq('status', 'fulfilled')
      .or(`fulfilled_at.gte.${iso},and(fulfilled_at.is.null,created_at.gte.${iso})`),
  )

  return data ?? []
}

// Fulfilled orders of one shop dated on or after `from`, with product ids, for the purchase-month report.
export async function fetchFulfilledSales(shopId, from) {
  const iso = from.toISOString()
  const data = unwrap(
    await supabase
      .from('orders')
      .select('fulfilled_at, created_at, order_items(product_id, quantity, price_at_purchase)')
      .eq('shop_id', shopId)
      .eq('status', 'fulfilled')
      .or(`fulfilled_at.gte.${iso},and(fulfilled_at.is.null,created_at.gte.${iso})`),
  )

  return data ?? []
}

// Orders created on or after `from`, with items, for dashboard summaries.
export async function fetchRecentOrders(shopId, from) {
  const data = unwrap(
    await supabase
      .from('orders')
      .select('status, created_at, fulfilled_at, order_items(quantity, price_at_purchase, product_id, products(name))')
      .eq('shop_id', shopId)
      .gte('created_at', from.toISOString()),
  )

  return data ?? []
}
