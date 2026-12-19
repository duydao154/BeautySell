# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Buyers (primary storefront users):** people in Vietnam buying beauty and personal-care products that were bought in Germany. They arrive through a shop's direct link, which the seller shares in chat or social media. They browse, fill a cart and send the order to the seller through WhatsApp or Facebook Messenger. Most use a phone.
- **Shop owner (admin):** the seller who buys the products in German shops and resells them. They manage products, stock, purchases (receipts) and orders, mostly **on a phone**, often on the go.

## Product Purpose

BeautySell turns chat-based reselling into a real shop. Buyers see the current catalog, stock and prices without asking in chat. The owner gets one place for stock, orders and purchase costs.

Success means:
- buyers can find a product, see its price in their own currency, and send a clear order in a few taps;
- the owner can answer "what's in stock, what's pending, what did I earn" without spreadsheets or scrolling through chats.

## Positioning

Compared with selling in a Facebook group or by chat:
- **Clear catalog and prices:** a browsable catalog with live stock status and prices in EUR or VND, instead of answering every "how much / still available?" message.
- **Owner knows margins:** the purchase price comes from the German receipts and sits next to the sale price, so the owner knows the profit per product.

## Operating Context

- Orders are not paid in the app. The cart creates an order with an 8-character reference and opens WhatsApp or Messenger with a prepared message. Payment and delivery are agreed in chat.
- An order reserves stock while it is pending. The owner marks it fulfilled or cancelled; stale pending orders expire.
- Purchases come from German store receipts (parsed by `scripts/receipts/`), and are recorded per product with the price paid.
- Products are added one by one or by CSV bulk import (`public/product-import-template.csv`). They have an EAN, category, price, quantity, image and optional external listing link.
- The admin has an AI shop assistant that can read stock, pending orders, sales and purchase history. It cannot change data.

## Capabilities and Constraints

- **Multi-shop:** each shop has its own slug (`/shop/:slug`). The cart holds items from one shop at a time.
- **Languages:** English and Vietnamese (`src/i18n/messages/`). All UI copy goes through i18n.
- **Currencies:** EUR and VND, chosen by the buyer.
- **Stack (existing):** React 19 + Vite, Tailwind 4, Supabase (Postgres, auth, storage, row-level security), Cloudflare Workers for hosting, AWS for the AI assistant.
- **Terms:** "order reference", "pending / fulfilled / cancelled / expired", "reserved" vs "free" stock, "purchase" (a stock purchase by the owner, from a receipt), "channel" (WhatsApp or Facebook).
- **Open:** the public name. The repo is "BeautySell", but the UI header says "Product Store".

## Brand Commitments

- Existing product names keep their original (often German) wording, e.g. "Garnier - Hautklar Tuchmaske Teebaumöl". Do not translate or shorten them.
- No other confirmed brand assets, logo or voice yet.

## Evidence on Hand

- Real catalog data in Supabase (e.g. "Beauty Shop", about 89 products, mostly Garnier) with real product photos.
- Real purchase receipts and parsed purchase history.
- `docs/mockups/admin-products-purchases.html`: an earlier admin mockup.
- No testimonials, reviews, sales figures or press. Do not invent any.

## Product Principles

1. **Phone first, both sides.** Buyers and the owner mostly use phones. Every flow must work one-handed at 375px wide.
2. **Show, don't make them ask.** Price, stock and availability are visible up front, so buyers don't have to ask in chat.
3. **Chat is the checkout.** The app prepares a clean order and hands it to WhatsApp or Messenger. It does not compete with them.
4. **Know the numbers.** The owner should always see cost, price and stock together.
5. **Two languages, two currencies, one truth.** English/Vietnamese and EUR/VND are equal citizens. Neither is an afterthought.

## Accessibility & Inclusion

- Target WCAG 2.1 AA colour contrast (4.5:1 for text). The primary colour was darkened to `#d03f24` on 2026-12-19 to meet it.
- Vietnamese text has many diacritics. Fonts and line heights must render them clearly.
