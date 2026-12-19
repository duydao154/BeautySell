import { supabase, unwrap } from '@/utils/supabaseClient'

export async function fetchAdminProducts() {
  const data = unwrap(
    await supabase
      .from('products')
      .select(
        'id, name, price, quantity, reserved_quantity, status, image_url, ean, category:categories(name)',
      )
      .order('name'),
  )

  return data ?? []
}

// Products with at least one purchase, each with its receipt lines (newest first).
export async function fetchPurchaseOverview() {
  const data = unwrap(
    await supabase
      .from('products')
      .select(
        'id, name, price, image_url, ean, cost_price, rrp_price, purchases:product_purchases!inner(id, purchased_on, invoice_number, order_number, quantity, unit_cost, unit_rrp, discount_pct)',
      )
      .order('name')
      .order('purchased_on', { referencedTable: 'product_purchases', ascending: false })
      .order('invoice_number', { referencedTable: 'product_purchases', ascending: false }),
  )

  return data ?? []
}

export async function fetchProductById(id) {
  return unwrap(await supabase.from('products').select('*').eq('id', id).single())
}

export async function createProduct(payload) {
  unwrap(await supabase.from('products').insert(payload))
}

export async function createProductsBatch(records, batchSize = 500) {
  for (let index = 0; index < records.length; index += batchSize) {
    const chunk = records.slice(index, index + batchSize)
    unwrap(await supabase.from('products').insert(chunk))
  }
}


export async function updateProduct(id, payload) {
  unwrap(await supabase.from('products').update(payload).eq('id', id))
}

export async function deleteProduct(id) {
  unwrap(await supabase.from('products').delete().eq('id', id))
}

export async function fetchPublicProductsByShopSlug(slug) {
  const data = unwrap(
    await supabase
      .from('products_public')
      .select('*')
      .eq('shop_slug', slug)
      .order('name'),
  )

  return data ?? []
}

export async function fetchPublicProduct(slug, productId) {
  return unwrap(
    await supabase
      .from('products_public')
      .select('*')
      .eq('id', productId)
      .eq('shop_slug', slug)
      .maybeSingle(),
  )
}

export async function fetchDashboardProducts() {
  const data = unwrap(
    await supabase
      .from('products')
      .select('id, name, price, quantity, reserved_quantity, status, cost_price, category:categories(name)'),
  )

  return data ?? []
}

export async function fetchPurchaseSpend() {
  const data = unwrap(
    await supabase.from('product_purchases').select('purchased_on, quantity, unit_cost, unit_rrp'),
  )

  return data ?? []
}
