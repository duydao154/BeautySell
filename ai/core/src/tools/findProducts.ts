import type { SupabaseClient } from '@supabase/supabase-js'
import { nameWordPatterns } from './nameMatch.ts'

export type FoundProduct = {
  id: string
  name: string
  categoryName: string | null
  priceEur: number
  freeStock: number // quantity - reserved_quantity
  status: string
}

type Row = {
  id: string
  name: string
  price: number
  quantity: number
  reserved_quantity: number
  status: string
  category: { name: string } | null
}

/**
 * The owner's products whose name contains every word of `text`
 * (case- and accent-insensitive), max 20.
 * RLS limits rows to the owner's shop(s). Phase 3 replaces this with semantic search.
 */
export async function findProducts(db: SupabaseClient, text: string): Promise<FoundProduct[]> {
  let query = db
    .from('products')
    .select('id, name, price, quantity, reserved_quantity, status, category:categories(name)')
  for (const pattern of nameWordPatterns(text)) {
    query = query.ilike('name', pattern)
  }

  const { data, error } = await query
    .order('name')
    .limit(20)
    .returns<Row[]>()

  if (error) throw new Error(`findProducts failed: ${error.message}`)

  return (data ?? []).map((row) => ({
    id: row.id,
    name: row.name,
    categoryName: row.category?.name ?? null,
    priceEur: Number(row.price),
    freeStock: row.quantity - row.reserved_quantity,
    status: row.status,
  }))
}
