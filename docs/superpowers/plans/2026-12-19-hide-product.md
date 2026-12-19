# Hide product from buyers — plan

Goal: admin picks **Hidden** in the product Status dropdown. Hidden products vanish from the storefront (list, category chips, detail page) and cannot be ordered. Admin still sees and edits them.

## Approach

Add a third value `hidden` to `products.status` (`available | sold_out | hidden`).

Why a status value and not a separate `is_hidden` column: it matches the ask (extend the existing dropdown), keeps one field to reason about, and needs no new form control.

Trade-off: while hidden, the product does not record whether it is also sold out. On unhide, admin picks `available` or `sold_out`; `fulfil_order` corrects it on the next sale anyway.

## Danger spots found

1. `fulfil_order` rewrites `status` from stock on every sale. Without a guard, a hidden product with a pending order becomes `available` again when that order is fulfilled.
2. `create_order` only rejects `status = 'sold_out'`. A hidden product left in a buyer's cart (or a direct RPC call) would still be orderable.
3. `products_public` view has no status filter. It is the only public read path, so the filter must live there (not only in the React query).
4. `cancel_order` / `expire_stale_orders` only flip `sold_out -> available`, so they already leave `hidden` alone. No change.

## Steps

### 1. DB migration `supabase/migrations/20261219120000_hide_product.sql`
- Drop and re-add `products_status_check` with `('available','sold_out','hidden')`.
- `create or replace view products_public ... where p.status <> 'hidden'`.
- `create_order`: change lock query to `status = 'available'` (rejects sold_out and hidden, raises `product_unavailable`).
- `fulfil_order`: add `when status = 'hidden' then 'hidden'` as the first `case` branch.
- Mirror all of the above into `supabase/schema.sql`.

### 2. DB tests `supabase/tests/hide_product.test.sql`
- Hidden product absent from `products_public`.
- `create_order` with a hidden product raises `product_unavailable`.
- `fulfil_order` on an order holding a now-hidden product keeps it `hidden`.

### 3. Frontend
- `src/schemas/productSchema.js`: add `hidden` to `PRODUCT_STATUSES` and the zod enum (use the constant in the enum).
- `src/components/product-form/ProductMetaFields.jsx`: add `<option value="hidden">` with hint text under the select ("Buyers will not see this product").
- `src/components/products/ProductStatusBadge.jsx`: three-way badge; new `badge-hidden` style (muted/neutral) in `src/theme/theme.css`.
- `src/pages/ProductDetail.jsx`: no change needed (view returns null, page shows not-found). Verify.
- `src/i18n/messages/en.js` + `vi.js`: `product.hiddenStatus`, `product.hiddenHint`.
- `src/utils/bulkImport.js`: accept `hidden` in the CSV `status` column; update `public/product-import-template.csv` note if any.

### 4. Optional (ask before doing)
- Admin products list: status filter chip (All / Available / Sold out / Hidden).
- Quick hide/unhide toggle in the products table row, without opening the edit form.
- AI admin tools (`ai/core/src/tools/findProducts.ts`, `lowStock.ts`): exclude or flag hidden products.

### 5. Verify
- Run DB tests (`supabase/tests/run.sh`).
- Dev server: hide a product, confirm gone from storefront list, category chips, and direct URL; still in admin list with Hidden badge; unhide restores it.
- Cart holding a since-hidden product: checkout shows the existing "unavailable" error.

## Open questions
- Hidden product already in a pending order: let the order be fulfilled (current plan) or block it?
- Do you want the optional items in step 4?
