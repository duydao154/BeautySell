import { supabase, unwrap } from '@/utils/supabaseClient'

export async function fetchAdminOrders() {
  const data = unwrap(
    await supabase
      .from('orders')
      .select('*, order_items(quantity, price_at_purchase, products(name, image_url))')
      .order('created_at', { ascending: false }),
  )

  return data ?? []
}

// Fulfilled orders dated (fulfilled_at, else created_at) on or after `from`, for revenue charts.
export async function fetchFulfilledOrders(from) {
  const iso = from.toISOString()
  const data = unwrap(
    await supabase
      .from('orders')
      .select('fulfilled_at, created_at, order_items(quantity, price_at_purchase)')
      .eq('status', 'fulfilled')
      .or(`fulfilled_at.gte.${iso},and(fulfilled_at.is.null,created_at.gte.${iso})`),
  )

  return data ?? []
}
