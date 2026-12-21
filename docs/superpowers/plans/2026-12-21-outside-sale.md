# Outside Sale Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let the admin record a sale made outside the app (own price per line, product picked by server-side autocomplete), saved as a fulfilled order that takes units off stock, and cancel it again.

**Architecture:** Two new SECURITY DEFINER Postgres functions (`create_offline_order`, `cancel_offline_order`) do validation, stock locking and writes in one transaction, like `create_order` / `fulfil_order`. A new admin page `/admin/orders/new` builds the lines; the Orders list gets a button, an "Outside sale" badge and a "Cancel sale" action.

**Tech Stack:** Supabase Postgres (plpgsql), React 19 + Vite, Tailwind 4, react-router-dom 7, existing i18n (en, vi).

**Spec:** `docs/superpowers/specs/2026-12-21-outside-sale-design.md`

## Global Constraints

- Channel value `offline`; UI label "Outside sale" (en), "Bán ngoài" (vi).
- Order reference `'OS' || upper(substr(md5(random()::text), 1, 6))`.
- Quantity per line ≤ free stock = `quantity - reserved_quantity`. Server error token: `sale_exceeds_free_stock:<product_id>`.
- Price each ≥ 0, max 2 decimals. Sale date required, not after `current_date`.
- Outside sales never fire `notify_order_created`, never reserve, never `pending`/`expired`.
- `hidden` product status is never changed by these functions.
- All UI copy through i18n (`src/i18n/messages/en.js` and `vi.js`). Product names shown as stored, never translated.
- Phone first: every screen works one-handed at 375px; desktop layout at ≥ 1024px per the desktop mockup.
- Every DB change goes in a new migration **and** is mirrored into `supabase/schema.sql`.
- Grants: `revoke execute ... from public, anon; grant execute ... to authenticated;` for both new functions.

## Review Focus

1. Two outside sales (or an outside sale and a buyer's `create_order`) on the same product at once → no oversell; rows locked `for update`, items processed in `product_id` order. Concurrency can't be shown in the single-session test runner: the reviewer checks the `for update` + ordering in Task 1; `offline_rejects_duplicate_product` pins the duplicate case.
2. Owner of shop B calling `create_offline_order` with shop A's id or a shop A product → rejected (`shop_not_found` / `product_not_found`). Tests: `offline_other_owner_rejected`, `offline_foreign_product_rejected`.
3. Cancelling an outside sale twice, or cancelling a whatsapp order with `cancel_offline_order` → `order_not_found`, stock unchanged. Test: `cancel_offline_twice_rejected`, `cancel_offline_rejects_app_order`.
4. Product with pending reservations: quantity 5, reserved 3 → selling 3 fails, selling 2 works and leaves status `sold_out`. Tests: `offline_respects_reserved`, `offline_sets_sold_out`.
5. Admin types fast / clears the search box → stale responses must not overwrite newer results (Task 4: ignore responses whose query ≠ current debounced query).

---

### Task 1: Database functions, channel and trigger

**Files:**
- Create: `supabase/migrations/20261221100000_offline_orders.sql`
- Modify: `supabase/schema.sql` (orders check, trigger, two new functions)
- Test: `supabase/tests/offline_orders.test.sql`

**Interfaces:**
- Produces:
  - `public.create_offline_order(p_shop_id uuid, p_sold_on date, p_customer_name text, p_items jsonb) returns text` — returns order reference. `p_items`: `[{ "product_id": uuid, "quantity": int > 0, "price": number >= 0 }]`.
  - `public.cancel_offline_order(p_order_id uuid) returns void`.
  - Error tokens: `shop_not_found`, `invalid_sale_date`, `invalid_items`, `product_not_found:<id>`, `sale_exceeds_free_stock:<id>`, `order_not_found`.

- [ ] **Step 1: Write the failing test** `supabase/tests/offline_orders.test.sql`, same style as `hide_product.test.sql` (print `PASS <name>` / `FAIL <name>`; set `request.jwt.claim.sub` to owner A `a4f3d519-331e-4927-b17c-a4bf627bd66f`; product A = `aaaaaaaa-0000-0000-0000-000000000001`, quantity 5, price 50). Checks:
  - `offline_creates_fulfilled`: sell 2 @ 42.50, sold_on today → returned ref `~ '^OS[0-9A-F]{6}$'`; order `channel='offline'`, `status='fulfilled'`, `expires_at is null`, `fulfilled_at is not null`; item `price_at_purchase = 42.50`; product `quantity = 3`, `reserved_quantity = 0`, `price = 50`.
  - `offline_backdated`: sold_on `current_date - 3` → `fulfilled_at::date = current_date - 3`.
  - `offline_future_date_rejected`: sold_on `current_date + 1` → `invalid_sale_date`.
  - `offline_respects_reserved`: after `create_order` reserving 2 of the remaining 3 → selling 2 raises `sale_exceeds_free_stock:%`; quantity unchanged.
  - `offline_sets_sold_out`: selling the last free 1 → `status = 'sold_out'`.
  - `offline_keeps_hidden`: hidden product with free stock → sale works, status stays `hidden`.
  - `offline_rejects_duplicate_product`, `offline_negative_price_rejected` (`-1`), `offline_three_decimals_rejected` (`1.005`), `offline_empty_items_rejected` → `invalid_items`.
  - `offline_other_owner_rejected`: jwt sub = owner B, shop A → `shop_not_found`.
  - `offline_foreign_product_rejected`: owner A, shop A, product `bbbbbbbb-0000-0000-0000-000000000002` → `product_not_found:%`.
  - `cancel_offline_restores`: cancel the first sale → status `cancelled`, product quantity back by 2, `sold_out` → `available` when free > 0.
  - `cancel_offline_twice_rejected`, `cancel_offline_rejects_app_order` (a whatsapp order id) → `order_not_found`.
  - `offline_channel_allowed`, and `insert ... channel 'sms'` raises `check_violation`.

- [ ] **Step 2: Run test to verify it fails**

Run: `bash supabase/tests/run.sh supabase/tests/offline_orders.test.sql`
Expected: FAIL / ERROR `function public.create_offline_order(...) does not exist`

- [ ] **Step 3: Write the migration**

  - `alter table public.orders drop constraint orders_channel_check, add constraint orders_channel_check check (channel in ('whatsapp','facebook','offline'));`
  - Recreate trigger: `drop trigger notify_order_created on public.orders; create trigger notify_order_created after insert on public.orders for each row when (new.channel <> 'offline') execute function public.notify_order_created();`
  - `create_offline_order`: `language plpgsql security definer set search_path to ''`. Order of work:
    1. `if not public.is_shop_owner(p_shop_id)` → `shop_not_found`.
    2. `p_sold_on is null or p_sold_on > current_date` → `invalid_sale_date`.
    3. Items: non-empty array; each object has uuid `product_id`, `quantity ~ '^[0-9]+$'` and > 0, `price` is a JSON number, ≥ 0, `= round(price, 2)`; no duplicate `product_id` → else `invalid_items`.
    4. Insert order: reference per Global Constraints, `channel 'offline'`, `status 'fulfilled'`, `customer_name = nullif(trim(p_customer_name), '')`, `contact_value null`, `expires_at null`, `fulfilled_at = case when p_sold_on = current_date then now() else p_sold_on + time '12:00' end`.
    5. Loop items **ordered by product_id**: `select quantity, reserved_quantity ... where id = ... and shop_id = p_shop_id for update`; missing → `product_not_found:<id>`; `quantity - reserved_quantity < qty` → `sale_exceeds_free_stock:<id>`; insert `order_items` with the given price; update product `quantity = quantity - qty`, status `case when status = 'hidden' then 'hidden' when quantity - qty - reserved_quantity <= 0 then 'sold_out' else status end`, `updated_at = now()`.
    6. Return reference.
  - `cancel_offline_order`: lock the order `where id = p_order_id and channel = 'offline' and status = 'fulfilled' and public.is_shop_owner(shop_id) for update`; missing → `order_not_found`. For each item: `quantity = quantity + qty`, status `case when status = 'sold_out' and quantity + qty - reserved_quantity > 0 then 'available' else status end`. Set order `status = 'cancelled'`.
  - Grants per Global Constraints.

- [ ] **Step 4: Run test to verify it passes**

Run: `bash supabase/tests/run.sh supabase/tests/offline_orders.test.sql supabase/migrations/20261221100000_offline_orders.sql`
Expected: only `PASS` lines, exit 0.

- [ ] **Step 5: Mirror into `supabase/schema.sql`** (check constraint, trigger `WHEN`, both functions, grants). Re-run the existing suites to catch regressions:

Run: `for t in hide_product product_purchases superuser; do bash supabase/tests/run.sh supabase/tests/$t.test.sql || echo "BROKEN $t"; done`
Expected: no `BROKEN`.

- [ ] **Step 6: Commit**

```bash
git add supabase/migrations/20261221100000_offline_orders.sql supabase/schema.sql supabase/tests/offline_orders.test.sql
git commit -m "add create/cancel offline order functions"
```

---

### Task 2: Data helpers, error mapping, copy

**Files:**
- Create: `src/utils/offlineSales.js`
- Modify: `src/i18n/mapBackendError.js`, `src/i18n/messages/en.js`, `src/i18n/messages/vi.js`

**Interfaces:**
- Consumes: Task 1 RPC names and tokens.
- Produces:
  - `createOfflineSale({ shopId, soldOn, customerName, lines }) => Promise<string>` — `soldOn` is `'YYYY-MM-DD'`; `lines: { productId, quantity, price }[]`; maps to `p_items` `{ product_id, quantity, price }`; returns the reference; throws via `unwrap`.
  - `cancelOfflineSale(orderId) => Promise<void>`.
  - i18n keys (en and vi): `orders.outsideSale` ("Outside sale"), `orders.newOutsideSale` ("＋ Outside sale"), `orders.cancelSale` ("Cancel sale"), `orders.cancelSaleConfirm` ("Cancel this sale? The units go back into stock."), `outsideSale.title`, `outsideSale.saleDate`, `outsideSale.customer`, `outsideSale.optional`, `outsideSale.products`, `outsideSale.searchPlaceholder` ("Search name or EAN to add…"), `outsideSale.noMatches`, `outsideSale.searching`, `outsideSale.free` ("{{count}} free"), `outsideSale.soldOut`, `outsideSale.stockDetail` ("{{quantity}} in stock · {{reserved}} reserved by pending orders"), `outsideSale.onlyFree` ("Only {{count}} free"), `outsideSale.qty`, `outsideSale.priceEach`, `outsideSale.lineTotal`, `outsideSale.appPrice` ("App price {{price}}"), `outsideSale.useAppPrice`, `outsideSale.remove`, `outsideSale.summary`, `outsideSale.productsCount`, `outsideSale.units`, `outsideSale.atAppPrices`, `outsideSale.difference`, `outsideSale.total`, `outsideSale.save` ("Save sale"), `outsideSale.saving`, `outsideSale.saved` ("Outside sale saved · stock updated"), `outsideSale.note` (desktop summary note), `outsideSale.emptyLines` ("Add at least one product"), `errors.sale_exceeds_free_stock` ("Not enough free stock for one of the products. Reload and check the quantities."), `errors.invalid_sale_date` ("The sale date can't be in the future.").
  - `BACKEND_ERROR_TOKENS` gains `'sale_exceeds_free_stock'` and `'invalid_sale_date'`, placed **before** `'insufficient_stock'` (longest-match-first list).

- [ ] **Step 1: Add helpers, tokens and copy** as listed.
- [ ] **Step 2: Verify**

Run: `npm run lint`
Expected: no errors.

Run: `grep -c "outsideSale\|sale_exceeds_free_stock\|invalid_sale_date\|cancelSale" src/i18n/messages/en.js src/i18n/messages/vi.js`
Expected: equal counts for both files.

- [ ] **Step 3: Commit**

```bash
git add src/utils/offlineSales.js src/i18n
git commit -m "add outside sale helpers and copy"
```

---

### Task 3: Orders list — button, badge, cancel sale

**Files:**
- Modify: `src/pages/AdminOrders.jsx`, `src/components/orders/ChannelBadge.jsx`, `src/components/orders/OrderActions.jsx`, `src/hooks/useOrderActions.js`, `src/theme/theme.css`

**Interfaces:**
- Consumes: `cancelOfflineSale(orderId)`, i18n keys from Task 2.
- Produces: `useOrderActions` returns `cancelOfflineSale(orderId)` too (confirm with `orders.cancelSaleConfirm`, `alert(mapError(error))` on failure, then `onSuccess`). Toast message read from `location.state.savedReference` (set by Task 5's navigate).

- [ ] **Step 1: Implement**
  - `ChannelBadge`: three-way; `offline` → class `badge-channel-offline`, text `orders.outsideSale`.
  - `theme.css`: `.badge-channel-offline { background: color-mix(in srgb, var(--color-secondary) 15%, white); color: var(--color-secondary-dark); }`.
  - `AdminOrders` header: keep "Expire stale" (`btn-outline`), add `<Link to="/admin/orders/new" className="btn btn-primary">` with `orders.newOutsideSale`. On mount, if `location.state?.savedReference`, show the existing toast (`src/store/toastStore.js`) with `outsideSale.saved`, expand that order, then clear state with `navigate(location.pathname, { replace: true, state: null })`.
  - `OrderActions`: for `order.channel === 'offline' && order.status === 'fulfilled'`, render status badge + date **and** an outline "Cancel sale" button calling `cancelOfflineSale`.
- [ ] **Step 2: Verify**

Run: `npm run lint`
Expected: no errors. Browser check happens in Task 6.

- [ ] **Step 3: Commit**

```bash
git add src/pages/AdminOrders.jsx src/components/orders src/hooks/useOrderActions.js src/theme/theme.css
git commit -m "show outside sales in orders list with cancel action"
```

---

### Task 4: Product autocomplete

**Files:**
- Create: `src/hooks/useProductSuggestions.js`, `src/components/outside-sale/ProductAutocomplete.jsx`

**Interfaces:**
- Consumes: `fetchAdminProducts({ shopId, search, page: 0, pageSize: 8 })` from `src/utils/products.js` (returns `{ products, total }`, each product has `id, name, price, quantity, reserved_quantity, status, image_url, ean`), `useDebouncedValue(value, 250)`, `ProductThumb`.
- Produces:
  - `useProductSuggestions(shopId, query) => { results, total, loading }` — fetches only when `query.trim().length >= 2`; drops a response if its query ≠ the latest debounced query.
  - `<ProductAutocomplete shopId onPick={(product) => void} />` — input with `role="combobox"`, `aria-expanded`, `aria-controls`; list `role="listbox"`, options `role="option"` with `aria-selected`, `aria-disabled` when free stock is 0. Each option: thumb, name with matched words highlighted (`<mark>`), EAN, `formatPrice(price)`, free count or `outsideSale.soldOut`. Keys: ↑/↓ move (skip disabled), Enter picks, Esc closes. Clicking outside closes. After a pick: clear input, keep focus. Footer row: key hints (desktop only, `hidden lg:flex`) and `total` matches. Shows spinner while `loading`, `outsideSale.noMatches` when empty.

- [ ] **Step 1: Implement hook and component.**
- [ ] **Step 2: Verify**

Run: `npm run lint`
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add src/hooks/useProductSuggestions.js src/components/outside-sale/ProductAutocomplete.jsx
git commit -m "add server-side product autocomplete"
```

---

### Task 5: Outside sale page

**Files:**
- Create: `src/pages/AdminOutsideSale.jsx`, `src/components/outside-sale/SaleLine.jsx`, `src/components/outside-sale/SaleSummary.jsx`
- Modify: `src/App.jsx` (route `orders/new` inside `RequireShop`, before `orders`)

**Interfaces:**
- Consumes: `ProductAutocomplete`, `createOfflineSale`, `formatPrice`, `useShop().shopId`, i18n keys.
- Produces: line state `{ productId, name, imageUrl, appPrice, freeQty, quantity, reserved, stockQty, priceText }`; `navigate('/admin/orders', { state: { savedReference } })` after save.

- [ ] **Step 1: Implement**
  - Form state: `soldOn` (default today as local `YYYY-MM-DD`, `<input type="date" max={today}>`), `customerName`, `lines`.
  - `onPick`: if the product is already a line, `quantity = min(quantity + 1, freeQty)`; else push with `quantity 1`, `priceText = appPrice.toFixed(2)`.
  - `SaleLine`: stepper (− disabled at 1, ＋ disabled at `freeQty`); typed quantity clamped to `1..freeQty`; when clamped at `freeQty` and `reserved > 0`, show `outsideSale.onlyFree` in `--color-loss`; detail line `outsideSale.free` or `outsideSale.stockDetail` when `reserved > 0`. Price input `inputMode="decimal"`, accepts `,` or `.`; invalid (empty, negative, > 2 decimals) shows red border and blocks save. When price ≠ appPrice: `outsideSale.appPrice` + `outsideSale.useAppPrice` link. Remove button with `aria-label` `outsideSale.remove`.
  - Layout: phone = stacked cards + sticky footer (count, units, at-app-prices, total, Save). `lg:` = two columns `grid-cols-[1fr_340px]`; lines rendered as a table; `SaleSummary` sticky on the right with difference (`--color-gain` / `--color-loss`) and `outsideSale.note`.
  - Save: disabled while saving, with no lines (`outsideSale.emptyLines`) or any invalid price. On error `mapError(error)` in an `alert-error` above the lines; lines stay.
- [ ] **Step 2: Verify**

Run: `npm run lint && npm run build`
Expected: both succeed.

- [ ] **Step 3: Commit**

```bash
git add src/pages/AdminOutsideSale.jsx src/components/outside-sale src/App.jsx
git commit -m "add outside sale page"
```

---

### Task 6: Apply migration and check in the browser

**Files:**
- Modify: `.gitignore` (add `.superpowers/`)

- [ ] **Step 1:** Ask the owner before applying `20261221100000_offline_orders.sql` to the Supabase project (it changes production). Apply only on a yes.
- [ ] **Step 2:** Start the dev server (`preview_start`, `.claude/launch.json`), log in as the shop owner, and check at 375px and 1280px:
  - Search "kerastase" finds accented names; 4+ digits search EAN; sold-out options can't be picked.
  - Changed price shows app price + reset; ＋ stops at free stock.
  - Save → back on Orders, toast, new order with "Outside sale" badge, product stock down in Products, dashboard revenue up.
  - Cancel sale → stock back, order cancelled, revenue back.
  - No console errors.
- [ ] **Step 3: Commit**

```bash
git add .gitignore
git commit -m "ignore brainstorm mockups"
```
