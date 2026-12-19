import type { SupabaseClient } from '@supabase/supabase-js'
import { nameWordPatterns } from './nameMatch.ts'

export type PurchaseHistory = {
  productId: string
  name: string
  ean: string | null
  currentSalePriceEur: number
  totals: { purchases: number; quantity: number; totalCostEur: number; averageUnitCostEur: number | null }
  purchases: {
    purchasedOn: string
    invoiceNumber: string
    quantity: number
    unitCostEur: number
    unitRrpEur: number | null
    discountPct: number | null
  }[]
}

type Row = {
  id: string
  name: string
  ean: string | null
  price: number
  purchases: {
    purchased_on: string
    invoice_number: string
    quantity: number
    unit_cost: number
    unit_rrp: number | null
    discount_pct: number | null
  }[]
}

/**
 * What the owner paid for a product: every purchase (date, invoice, quantity,
 * unit cost, RRP, discount), newest first, plus totals and average unit cost.
 *
 * `product` is an EAN (8-14 digits) or words from the name; every word must
 * appear in the name, accents optional. Max 10 products, 20 purchases each. RLS limits rows to
 * the owner's own products and purchases.
 */
export async function purchaseHistory(db: SupabaseClient, shopId: string, product: string): Promise<PurchaseHistory[]> {
  const text = product.trim()
  let query = db
    .from('products')
    .select(
      'id, name, ean, price, purchases:product_purchases(purchased_on, invoice_number, quantity, unit_cost, unit_rrp, discount_pct)',
    )
    .eq('shop_id', shopId)

  if (/^\d{8,14}$/.test(text)) {
    query = query.eq('ean', text)
  } else {
    for (const pattern of nameWordPatterns(text)) {
      query = query.ilike('name', pattern)
    }
  }

  const { data, error } = await query
    .order('name')
    .order('purchased_on', { referencedTable: 'product_purchases', ascending: false })
    .limit(10)
    .limit(20, { referencedTable: 'product_purchases' })
    .returns<Row[]>()

  if (error) throw new Error(`purchaseHistory failed: ${error.message}`)

  return (data ?? []).map((row) => {
    const purchases = row.purchases.map((p) => ({
      purchasedOn: p.purchased_on,
      invoiceNumber: p.invoice_number,
      quantity: p.quantity,
      unitCostEur: Number(p.unit_cost),
      unitRrpEur: p.unit_rrp == null ? null : Number(p.unit_rrp),
      discountPct: p.discount_pct,
    }))
    const quantity = purchases.reduce((sum, p) => sum + p.quantity, 0)
    const totalCostEur = Math.round(purchases.reduce((sum, p) => sum + p.quantity * p.unitCostEur, 0) * 100) / 100

    return {
      productId: row.id,
      name: row.name,
      ean: row.ean,
      currentSalePriceEur: Number(row.price),
      totals: {
        purchases: purchases.length,
        quantity,
        totalCostEur,
        averageUnitCostEur: quantity ? Math.round((totalCostEur / quantity) * 100) / 100 : null,
      },
      purchases,
    }
  })
}
