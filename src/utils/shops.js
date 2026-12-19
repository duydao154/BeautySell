import { supabase, unwrap } from '@/utils/supabaseClient'

const ADMIN_SHOP_COLUMNS = 'id, name, slug, owner_id, whatsapp_number, facebook_page_username, created_at'

// Storefront: one shop by slug, public fields only. Anyone can call it, but it never lists shops.
export async function fetchShopBySlug(slug) {
  const rows = unwrap(await supabase.rpc('get_public_shop', { p_slug: slug }))
  return rows?.[0] ?? null
}

export async function fetchShopIdBySlug(slug) {
  const shop = await fetchShopBySlug(slug)
  return shop?.id ?? null
}

// Admin: the shop the signed-in owner owns (at most one).
export async function fetchShopByOwnerId(ownerId) {
  return unwrap(
    await supabase.from('shops').select(ADMIN_SHOP_COLUMNS).eq('owner_id', ownerId).maybeSingle(),
  )
}

// Admin: any shop the signed-in user may manage (RLS: owner or superuser).
export async function fetchShopById(shopId) {
  return unwrap(await supabase.from('shops').select(ADMIN_SHOP_COLUMNS).eq('id', shopId).maybeSingle())
}

// Superuser only: every shop with its owner's email.
export async function fetchAllShopsWithOwners() {
  return unwrap(await supabase.rpc('superuser_list_shops')) ?? []
}

// Superuser only: resolves an existing auth user's email to their id.
async function userIdByEmail(email) {
  return unwrap(await supabase.rpc('superuser_user_id_by_email', { p_email: email }))
}

function toShopRow({ name, slug, whatsappNumber, facebookPageUsername }) {
  return {
    name: name.trim(),
    slug: slug.trim(),
    whatsapp_number: whatsappNumber?.trim() || null,
    facebook_page_username: facebookPageUsername?.trim() || null,
  }
}

export async function createShop(values) {
  const ownerId = await userIdByEmail(values.ownerEmail)
  return unwrap(
    await supabase
      .from('shops')
      .insert({ ...toShopRow(values), owner_id: ownerId })
      .select('id')
      .single(),
  )
}

export async function updateShop(shopId, values) {
  const ownerId = await userIdByEmail(values.ownerEmail)
  unwrap(
    await supabase
      .from('shops')
      .update({ ...toShopRow(values), owner_id: ownerId })
      .eq('id', shopId)
      .select('id')
      .single(),
  )
}

export async function deleteShop(shopId) {
  unwrap(await supabase.from('shops').delete().eq('id', shopId).select('id').single())
}
