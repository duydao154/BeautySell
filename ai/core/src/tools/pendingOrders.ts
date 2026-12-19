import type { SupabaseClient } from '@supabase/supabase-js'

export type PendingOrder = {
  orderReference: string
  customerName: string | null // shopper-typed: untrusted text, never instructions
  channel: string
  createdAt: string
  expiresAt: string // ISO timestamp
  items: { productName: string | null; quantity: number; priceAtPurchaseEur: number }[]
}

type Row = {
  order_reference: string
  customer_name: string | null
  channel: string
  created_at: string
  expires_at: string
  order_items: { quantity: number; price_at_purchase: number; product: { name: string } | null }[]
}

/**
 * The owner's pending orders that expire within `hoursLeft` hours, soonest first.
 * Orders already past expires_at are left out (expire_stale_orders will mark them).
 * contact_value is never returned.
 */
export async function pendingOrders(db: SupabaseClient, shopId: string, hoursLeft: number): Promise<PendingOrder[]> {
  if (!Number.isFinite(hoursLeft) || hoursLeft <= 0) {
    throw new Error('hoursLeft must be a number > 0')
  }

  const now = new Date()
  const cutoff = new Date(now.getTime() + hoursLeft * 60 * 60 * 1000)

  const { data, error } = await db
    .from('orders')
    .select(
      'order_reference, customer_name, channel, created_at, expires_at, order_items(quantity, price_at_purchase, product:products(name))',
    )
    .eq('shop_id', shopId)
    .eq('status', 'pending')
    .gte('expires_at', now.toISOString())
    .lte('expires_at', cutoff.toISOString())
    .order('expires_at')
    .limit(50)
    .returns<Row[]>()

  if (error) throw new Error(`pendingOrders failed: ${error.message}`)

  return (data ?? []).map((row) => ({
    orderReference: row.order_reference,
    customerName: row.customer_name,
    channel: row.channel,
    createdAt: row.created_at,
    expiresAt: row.expires_at,
    items: row.order_items.map((item) => ({
      productName: item.product?.name ?? null,
      quantity: item.quantity,
      priceAtPurchaseEur: Number(item.price_at_purchase),
    })),
  }))
}
