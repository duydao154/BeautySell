# Outside sale — design

Mockups: `.superpowers/brainstorm/106945-1797880084/content/outside-sale.html` (phone),
`.superpowers/brainstorm/5682-1797880431/content/outside-sale-desktop.html` (desktop).

## Intent

The shop owner also sells products outside the app (in person, through friends). They want to record those
sales in the admin so stock, revenue and the dashboard stay correct in one place. Outside prices often differ
from the app price, so each line's price is entered by hand.

## Goals

- Admin records an outside sale: sale date, optional customer name, one or more product lines (product, quantity, price each).
- Product field is an autocomplete; the search runs on the server (existing accent-insensitive name / EAN search).
- Price each starts at the app price and can be changed.
- Sale comes from the same stock as the app. Quantity per line is capped at **free stock** (`quantity - reserved_quantity`); the server rejects anything above it.
- Saved sale is a normal order: `status = 'fulfilled'`, units taken off `products.quantity`, counted in revenue, top products, purchase-month card and the AI sales summary with no changes there.
- Outside sales show in the Orders list with an "Outside sale" channel badge.
- Undo: "Cancel sale" on a fulfilled outside sale puts the units back and marks it cancelled.

## Non-goals

- Selling products that are not in the catalog.
- Selling more than free stock (blocked, by decision of the owner).
- Editing a saved outside sale (cancel and record again).
- Payment tracking, contact details.

## Anti-goals

- An outside sale must not send the new-order email (`notify_order_created`).
- An outside sale must not reserve stock or ever become `pending` / `expired`.
- Changing the price on a sale must not change the product's app price.

## Approaches

1. **One database function `create_offline_order` (picked).** Validates, locks the product rows, checks free stock, inserts order + items, takes stock off, all in one transaction. Matches how `create_order` / `fulfil_order` already work; owners have no insert policy on `orders`, so a SECURITY DEFINER function is the existing pattern.
2. Client inserts order and items, then calls `fulfil_order`. Rejected: needs new insert policies, is not atomic, and the stock check races with buyers' orders.
3. Reuse `create_order` then `fulfil_order`. Rejected: `create_order` forces the app price, requires contact/channel whatsapp|facebook, and fires the order email.

## Decisions

- New channel value `offline` (`orders_channel_check` extended). UI label "Outside sale".
- Order reference: `'OS'` + 6 uppercase hex chars.
- `fulfilled_at` = sale date: `now()` when the sale date is today, else the sale date at 12:00 in the database time zone. `expires_at = null`, `contact_value = null`.
- Sale date required, not in the future.
- `notify_order_created` trigger gets `WHEN (new.channel <> 'offline')`.
- Status after the sale: `hidden` stays `hidden`; free stock 0 → `sold_out`; else unchanged.
- Cancel (`cancel_offline_order`): only `offline` + `fulfilled` orders; adds units back; `sold_out` → `available` when free stock > 0; `hidden` stays.

## Builder's calls (marked as mine, not the owner's)

- Hidden products can be sold outside (they are still physical stock).
- Price each may be 0 (gift), max 2 decimals.
- The same product cannot appear on two lines: picking it again raises the quantity of the existing line.
- Autocomplete: 250 ms debounce, 2+ characters, 8 results, reuses `fetchAdminProducts`.
- New error token `sale_exceeds_free_stock` (the existing `insufficient_stock` text talks about "your cart").
