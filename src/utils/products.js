import { applyProductSearch } from '@/utils/productSearch'
import { supabase, unwrap } from '@/utils/supabaseClient'

export const PRODUCT_PAGE_SIZE = 24
export const ADMIN_PAGE_SIZE = 50

// One page of the shop's products, filtered on the server.
// Search matches the name (accent-insensitive) or, for digit queries, the EAN.
export async function fetchAdminProducts({ shopId, search = '', page = 0, pageSize = ADMIN_PAGE_SIZE }) {
  const from = page * pageSize
  let query = supabase
    .from('products')
    .select(
      'id, name, price, quantity, reserved_quantity, status, image_url, ean, category:categories(name)',
      { count: 'exact' },
    )
    .eq('shop_id', shopId)

  query = applyProductSearch(query, search, { allowEan: true })

  const { data, count } = unwrapWithCount(
    await query.order('name').order('id').range(from, from + pageSize - 1),
  )

  return { products: data ?? [], total: count ?? 0 }
}

// Products with at least one purchase, each with its receipt lines (newest first).
export async function fetchPurchaseOverview(shopId) {
  const data = unwrap(
    await supabase
      .from('products')
      .select(
        'id, name, price, image_url, ean, cost_price, rrp_price, purchases:product_purchases!inner(id, purchased_on, invoice_number, order_number, quantity, unit_cost, unit_rrp, discount_pct)',
      )
      .eq('shop_id', shopId)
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

// One page of a shop's public products, filtered by search text and category on the server.
export async function fetchPublicProductsByShopSlug(
  slug,
  { search = '', category = 'all', page = 0, pageSize = PRODUCT_PAGE_SIZE } = {},
) {
  const from = page * pageSize
  let query = supabase
    .from('products_public')
    .select('*', { count: 'exact' })
    .eq('shop_slug', slug)

  if (category !== 'all') query = query.eq('category_name', category)
  query = applyProductSearch(query, search)

  const { data, count } = unwrapWithCount(
    await query.order('name').order('id').range(from, from + pageSize - 1),
  )

  return { products: data ?? [], total: count ?? 0 }
}

// Distinct category names used by a shop's products (only one column is fetched).
export async function fetchPublicCategoryNames(slug) {
  const data = unwrap(
    await supabase
      .from('products_public')
      .select('category_name')
      .eq('shop_slug', slug)
      .not('category_name', 'is', null),
  )

  return [...new Set((data ?? []).map((row) => row.category_name))].sort((a, b) =>
    a.localeCompare(b),
  )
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

export async function fetchDashboardProducts(shopId) {
  const data = unwrap(
    await supabase
      .from('products')
      .select('id, name, price, quantity, reserved_quantity, status, cost_price, category:categories(name)')
      .eq('shop_id', shopId),
  )

  return data ?? []
}

// Every purchase row of one shop with its product name, for the purchase-month report.
export async function fetchPurchaseBatches(shopId) {
  const data = unwrap(
    await supabase
      .from('product_purchases')
      .select('product_id, purchased_on, quantity, unit_cost, created_at, product:products!inner(name, shop_id)')
      .eq('product.shop_id', shopId),
  )

  return data ?? []
}

function unwrapWithCount({ data, count, error }) {
  if (error) throw error
  return { data, count }
}
