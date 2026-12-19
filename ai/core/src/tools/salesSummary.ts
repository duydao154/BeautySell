import type { SupabaseClient } from '@supabase/supabase-js'

export type SalesSummary = {
  from: string
  to: string
  currency: 'EUR'
  orderCount: number
  revenue: number // sum of quantity * price_at_purchase
  topProducts: { productName: string; quantity: number; revenue: number }[]
}

type RpcResult = {
  orderCount: number
  revenue: number
  topProducts: { productName: string; quantity: number; revenue: number }[]
}

/**
 * Fulfilled orders between `from` (inclusive) and `to` (exclusive), via the
 * security-invoker SQL function public.ai_sales_summary, so RLS still applies.
 */
export async function salesSummary(db: SupabaseClient, shopId: string, from: string, to: string): Promise<SalesSummary> {
  const fromDate = new Date(from)
  const toDate = new Date(to)
  if (Number.isNaN(fromDate.getTime()) || Number.isNaN(toDate.getTime())) {
    throw new Error('from and to must be ISO dates, e.g. 2026-12-01')
  }
  if (fromDate >= toDate) {
    throw new Error('from must be before to')
  }

  const { data, error } = await db.rpc('ai_sales_summary', {
    p_shop_id: shopId,
    p_from: fromDate.toISOString(),
    p_to: toDate.toISOString(),
  })

  if (error) throw new Error(`salesSummary failed: ${error.message}`)

  const result = data as RpcResult
  return {
    from: fromDate.toISOString(),
    to: toDate.toISOString(),
    currency: 'EUR',
    orderCount: result.orderCount,
    revenue: Number(result.revenue),
    topProducts: result.topProducts.map((p) => ({ ...p, revenue: Number(p.revenue) })),
  }
}
