import type { SupabaseClient } from '@supabase/supabase-js'

export type LowStockProduct = {
  id: string
  name: string
  quantity: number
  reserved: number
  freeStock: number
}

type Row = { id: string; name: string; quantity: number; reserved_quantity: number }

/**
 * The owner's products whose free stock (quantity - reserved_quantity) is at or
 * below `threshold`, lowest first, max 50.
 * PostgREST can't filter on a computed column, so filtering happens here.
 */
export async function lowStock(db: SupabaseClient, shopId: string, threshold: number): Promise<LowStockProduct[]> {
  if (!Number.isInteger(threshold) || threshold < 0) {
    throw new Error('threshold must be a whole number >= 0')
  }

  const { data, error } = await db
    .from('products')
    .select('id, name, quantity, reserved_quantity')
    .eq('shop_id', shopId)
    .returns<Row[]>()

  if (error) throw new Error(`lowStock failed: ${error.message}`)

  return (data ?? [])
    .map((row) => ({
      id: row.id,
      name: row.name,
      quantity: row.quantity,
      reserved: row.reserved_quantity,
      freeStock: row.quantity - row.reserved_quantity,
    }))
    .filter((product) => product.freeStock <= threshold)
    .sort((a, b) => a.freeStock - b.freeStock || a.name.localeCompare(b.name))
    .slice(0, 50)
}
