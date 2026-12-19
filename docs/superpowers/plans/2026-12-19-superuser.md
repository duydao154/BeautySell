# Superuser role — plan

Goal: the shop directory (`/`, lists all shops) is visible only to a **superuser**. A superuser can do everything a shop admin can, on **any** shop. A normal admin stays limited to the shop they own.

## Current state

- `/` (`src/pages/Home.jsx`) is public. It calls `fetchAllShops()`; `shops` has `"Anyone can view shops" USING (true)`, so anon can list every shop through the API too.
- Admin = "a user who owns a shop". There is no role concept. `ShopProvider` loads the one shop where `owner_id = auth.uid()`.
- DB scoping is done by RLS through `public.is_shop_owner(shop_id)` (products, categories, orders, order_items, product_purchases, RPCs `cancel_order` / `fulfil_order` / `expire_stale_orders`). A few spots compare `owner_id = auth.uid()` directly: shops UPDATE/DELETE policies and the storage policies for product images.

## Approach

1. **Role storage:** new table `public.superusers (user_id uuid primary key references auth.users on delete cascade, created_at)`. RLS on, no policies for `anon` / `authenticated`, no grants: only `service_role` (SQL editor / dashboard) can add or remove a superuser.
   Why not `user_metadata`: the user can edit it. `app_metadata` would also work, but needs a custom JWT claim and token refresh after each change; a table is simpler and takes effect immediately.
2. **`public.is_superuser()`**: `security definer`, `stable`, `search_path = ''`, returns `exists (select 1 from public.superusers where user_id = (select auth.uid()))`. Granted to `authenticated`.
3. **Widen `is_shop_owner(shop_id)`** to `... owner_id = auth.uid() or public.is_superuser()`. Every RLS policy and RPC that uses it then works for a superuser on all shops with no per-policy change. Fix the direct `owner_id = auth.uid()` spots (shops UPDATE/DELETE, storage image policies) to use `is_shop_owner(id)` too.
4. **Superuser picks the active shop.** The admin UI keeps its "one shop at a time" model; only how that shop is chosen changes.

## Danger spots found

1. **Admin queries are not filtered by shop.** They rely on RLS to return only the owner's rows. Once a superuser passes `is_shop_owner` for every shop, these return **all shops mixed together**:
   - `src/utils/orders.js`: `fetchAdminOrders`, `fetchFulfilledOrders`, `fetchRecentOrders`
   - `src/utils/products.js`: `fetchAdminProducts`, `fetchPurchaseOverview`, `fetchDashboardProducts`, `fetchPurchaseSpend`
   - `ai/core/src/tools/*`: `lowStock`, `findProducts`, `pendingOrders`, `purchaseHistory`
   - `ai_sales_summary(p_from, p_to)` RPC (security invoker, no shop parameter)
   Every one must take `shopId` and add `.eq('shop_id', shopId)` (purchases: through `products!inner(shop_id)`). This is also defence-in-depth for normal admins.
2. **Writes by id only** (`updateProduct`, `deleteProduct`, `deleteCategory`, order RPCs). Safe: RLS still checks the row's shop; superuser is allowed on all. No change.
3. **Insert payloads** must carry the *active* shop id, not "the shop I own". They already use `shopId` from `useShop()`; once `useShop()` returns the selected shop, they follow.
4. **Storefront still needs anon shop lookup by slug** (`fetchShopBySlug`, `fetchShopIdBySlug`, `fetchShopCheckoutDetails`, `products_public` view). Removing the open SELECT on `shops` breaks these unless replaced (step 1).
5. **`expire_stale_orders`**: with a superuser it expires stale orders in every shop. Acceptable (it is a cleanup), but call out in review.
6. **`is_shop_owner` is granted to `anon`.** After the change it still returns false for anon (`auth.uid()` is null, no superuser row). OK.

## Steps

### 1. DB migration `supabase/migrations/20261219140000_superuser.sql`
- Create `public.superusers`; `enable row level security`; `revoke all ... from anon, authenticated`.
- Create `public.is_superuser()`; grant execute to `authenticated`.
- `create or replace function public.is_shop_owner(...)` adding `or public.is_superuser()`.
- Shops policies:
  - Drop `"Anyone can view shops"`.
  - Add `"Owners and superusers read shops"` `for select to authenticated using (public.is_shop_owner(id))`.
  - Replace UPDATE / DELETE policies with `public.is_shop_owner(id)`.
- Public shop lookup: `public.get_public_shop(p_slug text)` → `id, name, slug, whatsapp_number, facebook_page_username`, `security definer`, granted to `anon, authenticated`. One slug in, one row out: no listing.
- Check `products_public` still works after the shops SELECT change (it joins `shops` for `shop_slug`). If it is security invoker, make it read the slug through a definer path or set `security_invoker = false` on the view; decide after reading its definition.
- Storage policies (`supabase/storage-setup.sql` + live): use `public.is_shop_owner((storage.foldername(name))[1]::uuid)`.
- `ai_sales_summary`: add `p_shop_id uuid` and filter `o.shop_id = p_shop_id`. Drop the old 2-arg signature.
- Mirror all into `supabase/schema.sql`.

### 2. DB tests `supabase/tests/superuser.test.sql`
- Owner A cannot read/update shop B products, orders, purchases (regression).
- Superuser can select/insert/update/delete products, categories, purchases in A and B; can `fulfil_order` / `cancel_order` in both.
- Non-superuser `authenticated` cannot `insert into superusers` or read it.
- Anon: `select from shops` returns 0 rows; `get_public_shop('a-slug')` returns 1 row; `products_public` still lists visible products.
- Superuser can upload a product image into any shop folder.

### 3. Frontend: role in auth
- `src/utils/auth.js`: `fetchIsSuperuser()` → `supabase.rpc('is_superuser')`.
- `src/context/AuthProvider.jsx`: load `isSuperuser` after session; expose `isSuperuser` and `roleLoading`. Reset on sign-out.

### 4. Frontend: guard the shop directory
- New `src/components/SuperuserRouteGuard.jsx`: not signed in → `/admin/login`; signed in but not superuser → `/admin`.
- `src/App.jsx`: move `/` (Home) behind `SuperuserRouteGuard`. Storefront routes (`/shop/:slug`, product, cart) stay public.
- `src/pages/AdminLogin.jsx`: after sign-in, superuser → `/`, admin → `/admin`.
- Each shop card on Home gets two links: **Storefront** (`/shop/:slug`) and **Manage** (opens admin on that shop, step 5).

### 5. Frontend: active shop for superuser
- `src/utils/shops.js`: `fetchShopBySlugAdmin(slug)` (authenticated select with `owner_id, created_at`); switch storefront callers to `get_public_shop` RPC.
- `src/context/ShopProvider.jsx`:
  - Admin: unchanged (shop by `owner_id`).
  - Superuser: shop from `?shop=<slug>` in the URL, else last pick in `sessionStorage`, else none (show a "pick a shop" state linking to `/`).
  - Expose `isSuperuser` and `switchShop(slug)`.
- `src/layouts/AdminLayout.jsx`: for superuser, header shows a shop `<select>` (all shops) next to the shop name, plus an "All shops" link to `/`. Changing it calls `switchShop`, which clears cached page data (React state per page reloads on `shopId` change; check each page's effect deps include `shopId`).
- Keep `?shop=` on nav links (or rely on `sessionStorage`) so refresh keeps the same shop.

### 6. Frontend: scope every admin query by shop
- Add `shopId` param + `.eq('shop_id', shopId)` to every function in danger spot 1. Callers pass `shopId` from `useShop()` (`useDashboardData`, `usePagedProducts`, `AdminOrders`, `AdminPurchases`, ...).
- Update `scripts/checks/*.test.mjs` if they stub these functions.

### 7. AI assistant
- `ai/core/src/chat/adminTools.ts` + `tools/*`: each tool takes the active `shopId` and filters by it; `salesSummary` passes `p_shop_id`.
- `adminChat` request body gets `shopId`; server checks access with `is_shop_owner(shopId)` via the caller's token before running tools.
- `src/utils/adminChat.js` / `AdminAssistant.jsx`: send `shopId` from `useShop()`.
- `ai/mcp-server`: tools take a `shopId` arg (or default to the signed-in owner's shop when omitted).

### 8. i18n
- `en.js` + `vi.js`: `superuser.pickShop`, `superuser.allShops`, `superuser.switchShop`, `home.manage`, `home.storefront`.

### 9. Create the first superuser
- Document in `README.md`: run in the Supabase SQL editor
  `insert into public.superusers (user_id) select id from auth.users where email = '<email>';`

### 10. Verify
- `supabase/tests/run.sh` green.
- Browser: anon `/` → login; admin `/` → `/admin`; admin sees only own shop data; superuser `/` lists shops → Manage shop B → dashboard/products/orders show only B; switch to A in header → only A; create/edit/hide product, fulfil order, upload image in B as superuser.
- Storefront as anon still loads shop, product detail, checkout.

## Decisions (2026-12-19)

1. **Only a superuser** can create shops, delete shops and assign / change a shop's owner. Owners can still edit their own shop's other fields, but not `owner_id` and not delete the shop.
2. **A superuser cannot own a shop.** Enforced by a trigger on `shops` (owner must not be a superuser) and on `superusers` (user must not own a shop).
3. **No audit log.**
4. One owner owns at most one shop (the admin UI loads exactly one). Enforced by the same `shops` trigger on new writes only, so existing rows are not touched.

## Shop management (superuser)

- Shop directory lives at `/admin/shops` inside the admin layout (header, sign-out, language). `/` redirects: superuser → `/admin/shops`, signed-in admin → `/admin`, signed out → `/admin/login`.
- Directory: each shop shows name, slug, owner email, and actions **Manage** (sets active shop, opens `/admin`), **Storefront**, **Edit**, **Delete** (confirm modal).
- `/admin/shops/new` and `/admin/shops/:id/edit`: name, slug, owner email, WhatsApp number, Facebook page username.
- Owner is picked by email of an **existing** auth user. Creating user accounts stays in the Supabase dashboard (needs the service role key).
- DB helpers (security definer, superuser only): `superuser_list_shops()` (adds owner email), `superuser_user_id_by_email(p_email)`.
- RLS: `shops` INSERT and DELETE need `is_superuser()`. UPDATE: USING `is_shop_owner(id)`, WITH CHECK `owner_id = auth.uid() or is_superuser()` on the new row (a WITH CHECK of `is_shop_owner(id)` reads the pre-update row and would let an owner give the shop away; caught by the tests).
- Storage policy change goes in its own migration (`..._superuser_storage.sql`) because the SQL test harness has no `storage` schema.
