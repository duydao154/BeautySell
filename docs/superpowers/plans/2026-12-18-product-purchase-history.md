# Product Purchase History Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Store every receipt purchase (date, invoice, quantity, exact unit cost and list price) per product, and show it on a new admin Purchases page instead of one averaged cost. The Products table goes back to a sale-only view.

**Architecture:** New table `public.product_purchases` (one row per receipt line), owner-only via RLS. A trigger keeps `products.cost_price` / `products.rrp_price` equal to the **latest** purchase instead of an average. A migration backfills the 160 lines from the 56 L'Oréal receipts. A new admin page `/admin/purchases` lists every product with purchases (units bought, latest cost, cost range, RRP, sale price, margin) with an expandable row of receipt lines. The Products table drops the cost, RRP and margin columns. Mockup: `docs/mockups/admin-products-purchases.html`.

**Tech Stack:** Supabase Postgres 17 (plpgsql, RLS), React 19 + Vite, supabase-js, Tailwind 4, Python 3 (receipt parsing scripts), Docker `postgres:17` for local SQL tests.

**Spec:** "Option A" agreed in chat on 2026-12-18 (Purchase history). There is no separate spec file; the requirements are in the Goal above and the Global Constraints below.

## Global Constraints

- Receipt source: `~/Loreal_FF_Receipts/{2026-04,2026-06,2026-10}/*.pdf`. There are 56 invoices, 160 product lines and 85 EANs. `STANDARD_SHIPPIN` lines are not products.
- `unit_cost` = invoice line `Gesamtpreis inkl. MwSt.` ÷ `Anz.`, rounded to 2 decimals (what was actually paid per unit, incl. 19% VAT).
- `unit_rrp` = `Stückpreis (ohne MwSt.)` × 1.19, rounded to 2 decimals.
- `discount_pct` = `-Rabatt ÷ Stückpreis × 100`, rounded to a whole number. The values in the data are 42–76.
- "Latest purchase" = order by `purchased_on desc, invoice_number desc`. Ties on the same date are common (19 cases).
- Never store anything about the customer from the receipts: no name, address or `Kunden-Nr.`.
- `anon` must never be able to read `product_purchases`, and `products_public` must not gain cost columns.
- Shop: only `H-shop` (Beauty Shop). Every receipt EAN already exists there as a product.
- Migration filenames follow `YYYYMMDDHHMMSS_name.sql` in `supabase/migrations/`. The Supabase CLI is not installed.
- UI copy goes in both `src/i18n/messages/en.js` and `vi.js`.

## Review Focus

1. **Deleting a product's only purchase:** `cost_price` and `rrp_price` become `null`, not a stale value. The test is in Task 1.
2. **Two purchases on the same date:** the higher `invoice_number` wins as "latest". The test is in Task 1.
3. **Re-running the backfill migration:** no duplicate rows, thanks to `unique (product_id, invoice_number)` with `on conflict do nothing`. The test is in Task 2.
4. **Anon reading purchases through the REST API:** the request is rejected, and so is any write as anon. The test is in Task 1.
5. **A product with no purchases** (the 4 older H-shop products and all duy-shop products): it does not appear on the Purchases page, and the Products page still lists it. The check is in Task 3.

---

## File Structure

| File | Responsibility |
|---|---|
| `supabase/tests/stubs.sql` | Minimal Supabase stand-ins (roles `anon`/`authenticated`, `auth.uid()`, `net`, `vault`, `supabase_functions`) so `supabase/schema.sql` loads into plain Postgres |
| `supabase/tests/run.sh` | Starts `postgres:17` in Docker, loads stubs + schema + seed + migrations, runs a test file, and fails on any `FAIL` line |
| `supabase/tests/product_purchases.test.sql` | Assertions for Tasks 1–2 |
| `supabase/migrations/20261218130000_product_purchases.sql` | Table, constraints, RLS, grants, latest-price trigger |
| `scripts/receipts/parse_receipts.py` | PDF text (from `pdftotext -layout`) → CSV of receipt lines |
| `scripts/receipts/gen_purchases_backfill.py` | Receipt CSV → backfill migration SQL |
| `supabase/migrations/20261218130100_backfill_loreal_purchases.sql` | Generated: inserts the 160 purchases |
| `src/utils/products.js` | `fetchAdminProducts` back to sale columns; new `fetchPurchaseOverview` |
| `src/utils/purchases.js` | Pure helpers: `summarizePurchases(purchases)` |
| `src/components/purchases/PurchasesTable.jsx` | One row per product, expand/collapse |
| `src/components/purchases/PurchaseLines.jsx` | Receipt lines for one product (nested table) |
| `src/pages/AdminPurchases.jsx` | Page: title, search, totals, table |
| `src/App.jsx`, `src/layouts/AdminLayout.jsx` | Route `/admin/purchases` and nav link |
| `src/components/products/ProductsTable.jsx` | Back to sale columns (image, name + EAN, category, price, quantity, status, actions) |
| `src/i18n/messages/en.js`, `vi.js` | New labels |
| `supabase/schema.sql` | Refreshed snapshot after applying |

---

### Task 1: `product_purchases` table, security and latest-price trigger

**Files:**
- Create: `supabase/tests/stubs.sql`, `supabase/tests/run.sh`, `supabase/tests/product_purchases.test.sql`
- Create: `supabase/migrations/20261218130000_product_purchases.sql`

**Interfaces:**
- Produces: table `public.product_purchases(id uuid pk, product_id uuid not null → products on delete cascade, purchased_on date not null, invoice_number text not null, order_number text, quantity integer not null check > 0, unit_cost numeric(10,2) not null check >= 0, unit_rrp numeric(10,2) check >= 0, discount_pct smallint check between 0 and 100, created_at timestamptz default now(), unique (product_id, invoice_number))`. Index `(product_id, purchased_on desc)`.
- Produces: function `public.sync_product_latest_purchase()` returning trigger, `set search_path = ''`, security invoker. It runs after insert/update/delete on `product_purchases` and sets `products.cost_price` / `rrp_price` from the latest purchase of `coalesce(new.product_id, old.product_id)`, or `null` when there are none.
- Produces: RLS on `product_purchases`. Policies for select/insert/update/delete `to authenticated` use `exists (select 1 from public.products p where p.id = product_id and public.is_shop_owner(p.shop_id))`, and update also gets `with check`. Grants: `revoke all … from anon, public`; `grant select, insert, update, delete … to authenticated`.

- [ ] **Step 1: Build the test harness.** `run.sh <test.sql> [migration…]` loads `stubs.sql`, then `supabase/schema.sql`, the default grants (all tables to `anon`/`authenticated`, the same as Supabase), a seed of 2 shops, 2 owners and 3 products (one with an EAN), the migrations given, and finally the test file. It prints the psql output and exits non-zero if any line contains `FAIL`. The stub contents are the ones already used ad hoc in this session: `auth.uid()` reads `current_setting('request.jwt.claim.sub', true)`.

- [ ] **Step 2: Write the failing tests** in `product_purchases.test.sql`. Each check prints `PASS <name>` or `FAIL <name>`:
  - `latest_wins`: insert purchases dated 2026-04-10 (cost 36.36, rrp 90.90) and 2026-07-14 (cost 19.40, rrp 77.62) → the product has `cost_price = 19.40` and `rrp_price = 77.62`.
  - `same_day_tiebreak`: two purchases on the same date with invoices `5101400450` (cost 10.00) and `5101400451` (cost 12.00) → `cost_price = 12.00`.
  - `delete_falls_back`: delete the 2026-07-14 row → `cost_price = 36.36`. Delete the last row → `cost_price is null` and `rrp_price is null`.
  - `duplicate_rejected`: a second insert with the same `(product_id, invoice_number)` raises `unique_violation`.
  - `qty_positive`: `quantity = 0` raises `check_violation`.
  - `anon_denied`: `set role anon; select … from product_purchases` raises `insufficient_privilege`.
  - `other_owner_hidden`: as owner B, `count(*)` of owner A's purchases = 0, and an insert for owner A's product is rejected by RLS.
  - `public_view_clean`: `products_public` has no column named `cost_price`, `rrp_price` or `unit_cost`.

- [ ] **Step 3: Run the tests and see them fail**
  Run: `bash supabase/tests/run.sh supabase/tests/product_purchases.test.sql`
  Expected: `FAIL` lines, or the error `relation "public.product_purchases" does not exist`. The exit code is non-zero.

- [ ] **Step 4: Write `20261218130000_product_purchases.sql`** with the table, constraints, index, RLS, grants and trigger exactly as described under Interfaces, wrapped in `begin; … commit;` and safe to re-run (`if not exists`, `drop policy if exists`, `create or replace`). The trigger is `after insert or update or delete … for each row`.

- [ ] **Step 5: Run the tests and see them pass**
  Run: `bash supabase/tests/run.sh supabase/tests/product_purchases.test.sql supabase/migrations/20261218130000_product_purchases.sql`
  Expected: only `PASS` lines, exit code 0.

- [ ] **Step 6: Commit**
  ```bash
  git add supabase/tests supabase/migrations/20261218130000_product_purchases.sql
  git commit -m "add product_purchases table with latest-price sync"
  ```

### Task 2: Backfill the 160 L'Oréal receipt lines

**Files:**
- Create: `scripts/receipts/parse_receipts.py`, `scripts/receipts/gen_purchases_backfill.py`
- Create (generated): `supabase/migrations/20261218130100_backfill_loreal_purchases.sql`
- Modify: `supabase/tests/product_purchases.test.sql` (add backfill checks)

**Interfaces:**
- Consumes: the `product_purchases` table from Task 1. H-shop products are matched by `ean` (added in `20261218100000_loreal_receipt_products.sql`).
- Produces: `parse_receipts.py <txt_dir>` prints a CSV to stdout with columns `invoice,order,date,ean,name,qty,unit_net,disc_net,unit_net_after,total_net,vat_pct,total_gross`. It exits non-zero if an invoice's line sum differs from its `Gesamtbetrag` by more than €0.02. Name continuation lines stop at `^\d+\s+(\d{8,14}|STANDARD)`.
- Produces: `gen_purchases_backfill.py <receipt_csv> <out_sql>` writes one `insert … select … from (values …) join products on ean and shop slug 'H-shop' … on conflict (product_id, invoice_number) do nothing`. The file ends with a `do $$` block that raises if `count(*)` of H-shop purchases is below 160.

- [ ] **Step 1: Add failing backfill tests** to the test file:
  - `backfill_count`: 160 purchase rows.
  - `backfill_units`: `sum(quantity)` = 304.
  - `genifique_history`: the product with EAN `3614274654332` has 8 purchase rows (12 units) with the distinct unit costs {36.36, 19.40, 31.27}. Its latest row is invoice `5101519077` dated 2026-11-21, and the product has `cost_price = 31.27` and `rrp_price = 78.18`.
  - `rerun_idempotent`: applying the backfill a second time keeps the count at 160.
  The seed for these tests is the 85 H-shop products with EANs. Generate it from `exports/loreal_products_review.csv` inside `run.sh` when the file exists.

- [ ] **Step 2: Run the tests and see them fail** (the backfill file doesn't exist yet). Expected: `FAIL backfill_count`.

- [ ] **Step 3: Write the scripts.** `parse_receipts.py` is the parser already proven this session (all 56 invoice totals matched). Generate the migration:
  ```bash
  mkdir -p /tmp/rcpt && for f in ~/Loreal_FF_Receipts/*/*.pdf; do pdftotext -layout "$f" /tmp/rcpt/$(basename "$f" .pdf).txt; done
  python3 -I scripts/receipts/parse_receipts.py /tmp/rcpt > /tmp/rcpt/lines.csv
  python3 -I scripts/receipts/gen_purchases_backfill.py /tmp/rcpt/lines.csv supabase/migrations/20261218130100_backfill_loreal_purchases.sql
  ```
  The parser output is not committed, because it is derived from private receipts. Only the generated migration is committed, and it contains no customer data.

- [ ] **Step 4: Run all tests and see them pass**
  Run: `bash supabase/tests/run.sh supabase/tests/product_purchases.test.sql supabase/migrations/20261218130000_product_purchases.sql supabase/migrations/20261218130100_backfill_loreal_purchases.sql`
  Expected: all `PASS`.

- [ ] **Step 5: Commit**
  ```bash
  git add scripts/receipts supabase/migrations/20261218130100_backfill_loreal_purchases.sql supabase/tests
  git commit -m "backfill loreal receipt purchases"
  ```

### Task 3: Purchases page, Products table back to sale view

**Files:**
- Modify: `src/utils/products.js`, `src/components/products/ProductsTable.jsx`, `src/App.jsx`, `src/layouts/AdminLayout.jsx`
- Create: `src/utils/purchases.js`, `src/components/purchases/PurchasesTable.jsx`, `src/components/purchases/PurchaseLines.jsx`, `src/pages/AdminPurchases.jsx`
- Modify: `src/i18n/messages/en.js`, `src/i18n/messages/vi.js`

**Interfaces:**
- Consumes: the `product_purchases` columns from Task 1.
- Produces: `fetchPurchaseOverview()` in `src/utils/products.js` → products that have at least one purchase: `select('id, name, price, image_url, ean, cost_price, rrp_price, purchases:product_purchases!inner(id, purchased_on, invoice_number, order_number, quantity, unit_cost, unit_rrp, discount_pct)')`, ordered by name, purchases ordered `purchased_on desc, invoice_number desc` via `referencedTable`.
- Produces: `summarizePurchases(purchases) → { count, units, minCost, maxCost, costChanged }` in `src/utils/purchases.js`.
- `fetchAdminProducts` drops `cost_price, rrp_price` and keeps `ean`.
- New i18n: `nav.purchases`; `purchases.{title, subtitle, loading, empty, search, receiptLines, unitsBought, products, costChanged, bought, units, latestCost, costRange, salePrice, purchaseCount, purchaseCount_other, linesSummary, latestNote, latest, date, order, qty, unitCost, discount, lineTotal}` in en and vi.

- [ ] **Step 1:** `summarizePurchases` with a quick node check: Génifique-like input (costs 36.36, 19.40, 31.27; qty 12) → `{count: 8, units: 12, minCost: 19.4, maxCost: 36.36, costChanged: true}`; empty array → `count 0, costChanged false`.
- [ ] **Step 2:** Products table back to sale columns; `fetchAdminProducts` without cost columns.
- [ ] **Step 3:** Purchases page per the mockup: totals (receipt lines, units bought, products, cost changed), search by name or EAN, table (image, product + EAN + "N purchases" toggle, bought, latest cost, cost range or "—", RRP, sale price, margin), expanded row with receipt lines (date, order, qty, unit cost, RRP, discount, line total), newest marked "Latest".
- [ ] **Step 4: Verify** `npm run lint && npm run build` (0 errors). In the browser as Beauty Shop: `/admin/products` shows no cost columns; `/admin/purchases` shows Génifique with 8 purchases, €31.27, range €19.40 – €36.36; no console errors. Before Task 4 the live table does not exist, so the page shows its error/empty state; full check after Task 4.
- [ ] **Step 5: Commit**
  ```bash
  git add src
  git commit -m "add admin purchases page, products table back to sale view"
  ```

### Task 4: Apply to the live database

**Files:**
- Modify: `supabase/schema.sql` (refreshed dump)

- [ ] **Step 1: Back up** `public.products` with `pg_dump --data-only --table=public.products` through `$SUPABASE_POOLER_URL` into the scratchpad.
- [ ] **Step 2: Apply** both migrations in order with `psql -v ON_ERROR_STOP=1`. Expected: `INSERT 0 160`, then `COMMIT`.
- [ ] **Step 3: Verify live:**
  - `select count(*), sum(quantity) from product_purchases` → `160 | 304`.
  - An anonymous REST request to `/rest/v1/product_purchases` → 401 / `42501`.
  - Génifique Ultimate Set has `cost_price = 31.27`.
  - `/admin/purchases` shows Génifique with 8 purchases and range €19.40 – €36.36, with no console errors.
- [ ] **Step 4: Refresh `supabase/schema.sql`** with `pg_dump --schema-only --no-owner --no-privileges --schema=public`. Check that it contains no `eyJ` or `sb_secret_` string. Commit:
  ```bash
  git add supabase/schema.sql
  git commit -m "refresh schema snapshot after purchase history"
  ```

## Out of scope

- A form for entering new purchases in admin. New receipts arrive through the scripts plus a migration for now.
- Tracking which purchase each sold unit came from, so each sale carries its own cost (Option B).
