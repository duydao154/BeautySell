import type { SupabaseClient } from '@supabase/supabase-js'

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
 * The owner's products whose name contains `text` (case-insensitive), max 20.
 * RLS limits rows to the owner's shop(s). Phase 3 replaces this with semantic search.
 */
export async function findProducts(db: SupabaseClient, text: string): Promise<FoundProduct[]> {
  // Escape LIKE wildcards so "50%" matches literally.
  const pattern = `%${text.replace(/[\\%_]/g, (c) => `\\${c}`)}%`

  const { data, error } = await db
    .from('products')
    .select('id, name, price, quantity, reserved_quantity, status, category:categories(name)')
    .ilike('name', pattern)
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
