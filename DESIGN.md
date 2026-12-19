---
name: BeautySell
description: A plain, warm shop shelf for German beauty products, sold by chat to buyers in Vietnam.
colors:
  primary: "#d03f24"
  primary-dark: "#a8321b"
  secondary: "#14b8a6"
  secondary-dark: "#0f8f86"
  bg: "#fffbf7"
  surface: "#ffffff"
  border: "#f0e9e2"
  text: "#221f2e"
  text-muted: "#6b7280"
  text-on-primary: "#ffffff"
  success: "#16a34a"
  sold-out: "#e53e3e"
  warning: "#f59e0b"
  warning-text: "#b45309"
  whatsapp: "#25d366"
  messenger: "#0084ff"
typography:
  headline:
    fontFamily: "system-ui, 'Segoe UI', Roboto, sans-serif"
    fontSize: "1.875rem"
    fontWeight: 600
    lineHeight: 1.2
  price:
    fontFamily: "system-ui, 'Segoe UI', Roboto, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 600
    lineHeight: 1.33
  body:
    fontFamily: "system-ui, 'Segoe UI', Roboto, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  body-sm:
    fontFamily: "system-ui, 'Segoe UI', Roboto, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.43
  label:
    fontFamily: "system-ui, 'Segoe UI', Roboto, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 500
    lineHeight: 1.33
    letterSpacing: "0.04em"
rounded:
  sm: "8px"
  md: "14px"
  pill: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "40px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.text-on-primary}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.sm}"
    padding: "10px 16px"
  button-primary-hover:
    backgroundColor: "{colors.primary-dark}"
  button-outline:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.sm}"
    padding: "10px 16px"
  button-outline-hover:
    backgroundColor: "{colors.bg}"
  button-lg:
    padding: "12px 20px"
  card:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.md}"
  input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.sm}"
    padding: "10px 12px"
  filter-chip:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.pill}"
    padding: "6px 14px"
  filter-chip-active:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.text-on-primary}"
  badge:
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "4px 10px"
  toast:
    backgroundColor: "{colors.text}"
    textColor: "{colors.surface}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.sm}"
    padding: "12px 16px"
---

# Design System: BeautySell

## Overview

**Creative North Star: "The Corner Drugstore"**

A tidy neighbourhood drugstore: clean shelves, good light, everything priced, nothing shouting. The products are the colour. Garnier orange, Nivea blue and pastel bottles carry the visual energy, so the interface itself stays clean, efficient and neutral. Warm off-white and white surfaces, a single rust-red for action, and the device's own system font keep the chrome out of the way.

The shop has two sides that share one shelf. The storefront is browsed by buyers on phones who want to see a price and tap "add". The admin is used by the owner, also mostly on a phone, who wants stock, orders and margins at a glance. Both use the same tokens and components. Admin screens get denser, not different.

The system rejects **marketplace clutter**: no banner stacks, countdown deals, flashing badges or "HOT" stickers. It also rejects the **generic SaaS dashboard** look: no cold blue-grey chrome, no gradients, no hero metrics decorated for their own sake.

**Key Characteristics:**
- Warm neutral ground, white cards, one action colour.
- Product photography is the only rich colour on screen.
- System font throughout, with weight (500/600) rather than size doing most of the hierarchy work.
- Soft, low shadows and gently rounded corners: friendly, never glossy.
- Status is shown by tinted pill badges, never by full-bleed colour blocks.

## Colors

A warm-neutral palette with a single rust-red action colour. Everything else is either surface, ink or status.

### Primary
- **Drugstore Rust** (#d03f24): every primary action (Add to Cart, Send Order, Sign in), links, the active filter chip, the active nav item, the cart badge and the quick-add button. It was darkened from coral so that white text on it passes WCAG AA (4.75:1).
- **Deep Rust** (#a8321b): the hover and pressed state of Drugstore Rust only.

### Secondary
- **Pharmacy Teal** (#14b8a6), **Deep Teal** (#0f8f86) for hover: used once, for the `btn-secondary` button. Treat it as reserved, not as a second brand colour.

### Neutral
- **Shelf Paper** (#fffbf7): the page background, table header rows and outline-button hover.
- **Card White** (#ffffff): cards, inputs, header bar, tables.
- **Hairline** (#f0e9e2): all borders and dividers.
- **Ink** (#221f2e): body text, headings and the toast background.
- **Muted Ink** (#6b7280): secondary text, prices on cards, metadata, table headers (4.69:1 on Shelf Paper).

### Status and channels
- **Fulfilled Green** (#16a34a), **Sold-out Red** (#e53e3e), **Pending Amber** (#f59e0b) with **Amber Text** (#b45309) for amber words on white.
- **WhatsApp Green** (#25d366) and **Messenger Blue** (#0084ff): only on the matching channel button and channel badge.

### Named Rules
**The One Rust Rule.** Drugstore Rust means "act here" or "you are here". If something is rust-red and you can't tap it or it isn't the current selection, it is wrong.

**The Tint, Don't Fill Rule.** Status badges use the status colour at 12–18% mixed into white with the full colour as text. Only Sold Out is a solid red pill, because it must read over a product photo.

**The Amber Text Rule.** Pending Amber (#f59e0b) is 2.15:1 on white and never carries text. Use Amber Text (#b45309) for words.

## Typography

**Display / Body / Label Font:** the system UI stack (`system-ui, 'Segoe UI', Roboto, sans-serif`). It is native, fast and renders Vietnamese diacritics reliably on every phone. There is no display face and no mono face.

### Hierarchy
- **Headline** (600, 1.875rem): page titles: shop name, product name, "Cart", admin page titles.
- **Price** (600, 1.5rem): the price on the product page, directly under the name.
- **Body** (400, 1rem, line-height 1.5): base text and product names on cards (0.875rem on phones).
- **Body Small** (400–500, 0.875rem): most UI text: buttons, inputs, table cells, subtitles, chips.
- **Label** (500, 0.75rem, uppercase, 0.04em tracking): table column headers. The brand label in the header uses 0.06em tracking in Drugstore Rust.

### Named Rules
**The Weight Over Size Rule.** Hierarchy steps are 0.75 → 0.875 → 1 → 1.5 → 1.875rem. Emphasis inside a step comes from weight 500 or 600, never from a new size.

**The Keep the Name Rule.** Product names stay in their original wording, often German. Let them wrap; never truncate them on the product page.

## Layout

- **Container:** the app is a single centred column, max 1126px wide, with Hairline borders left and right. Page padding is 24px horizontal and 40px vertical on storefront pages (32px in admin).
- **Breakpoints:** Tailwind defaults: `sm` 640px and `lg` 1024px. Phone is the baseline; `sm`/`lg` only add columns or space.
- **Product grid:** 2 columns on phones (12px gap), 2 from `sm` (24px gap), 3 from `lg`. Cards are square image on top, text below.
- **Product page:** image and details stack on phones; side by side, 2 equal columns, from `lg`.
- **Spacing rhythm:** 4 / 8 / 16 / 24 / 40px. 8px between chips and small controls, 16px inside cards and between list items, 24px between page sections.
- **Horizontal scroll:** filter chips scroll sideways on one row rather than wrapping. Tables scroll inside `.table-wrap`.

### Admin on phones
The owner runs the shop mostly from a phone, so the admin follows the same phone-first baseline as the storefront. These rules were set on 2026-12-19, and all current admin screens follow them.

- **Navigation:** below 640px the admin nav links sit on one row that scrolls sideways, like the filter chips, with the active link in Drugstore Rust. They never overflow the screen edge.
- **Dashboard tiles:** a 2-column grid on phones (12px gap), more columns from `sm`.
- **Lists instead of wide tables:** below 640px, each table row becomes a stacked card. The product name and photo go on top, then the key figures (price, stock, status) on one line, then actions. Full tables return from `sm` up. Sideways-scrolling tables are a fallback only for read-only data with many columns.
- **Filters:** status and category filters use the filter-chip row, not full-size buttons. Separate one-off actions (such as "Expire stale") from the filter row.
- **Touch targets:** row actions are at least 44px tall on phones. Keep Delete visually and physically apart from Edit (at least 16px).
- **Page padding:** 16px horizontal on admin screens below 640px, 24px from `sm`.
- **Assistant button:** the floating assistant button must not cover the last row's actions. Admin content keeps at least 80px of bottom space on phones.

## Elevation & Depth

Mostly flat, with one soft ambient shadow to lift white cards off Shelf Paper. Depth is tonal first (white on warm off-white plus a Hairline border); the shadow only confirms it.

**Shadow Vocabulary:**
- `0 2px 12px rgba(34, 31, 46, 0.08)` (`--shadow-card`): every card and table container at rest.
- `0 4px 16px rgba(34, 31, 46, 0.12)`: a linked card on hover, together with a Drugstore Rust border.
- `0 2px 8px rgba(34, 31, 46, 0.25)`: the floating quick-add button over product photos.
- `0 8px 24px rgba(34, 31, 46, 0.25)`: the toast, the only element that floats above the page.

### Named Rules
**The Shelf Rule.** Cards rest on the shelf; they don't hover over it. Use only the card shadow at rest, and the slightly deeper one only as hover feedback.

## Shapes

Gently rounded and friendly, never sharp and never blobby.
- **8px** (`--radius-sm`): buttons, inputs, selects, steppers, alerts, the toast and order item rows.
- **14px** (`--radius-md`): cards, table containers and info panels.
- **Pill** (9999px): filter chips, badges, the cart badge and the round quick-add button.

Borders are always 1px Hairline. Product images are clipped by their card's 14px radius and fill a square frame.

## Components

### Buttons
Plain, compact and clearly labelled. 8px radius, 10px × 16px padding, 0.875rem weight 500, colour transitions over 0.15s.
- **Primary:** Drugstore Rust with white text; hover Deep Rust.
- **Outline:** Card White with Ink text and a Hairline border; hover Shelf Paper. Used for secondary actions (Clear cart, Sign out, unselected filters).
- **Large (`btn-lg`):** 12px × 20px padding, 1rem text. For the main action on a page (Add to Cart on the product page).
- **Channel buttons:** WhatsApp Green and Messenger Blue with white text, only in checkout.
- **Text danger button:** Sold-out Red text with no background, for Delete in tables.
- **Disabled:** 60% opacity and a not-allowed cursor.

### Quick-add button
The storefront's signature shortcut: a 40px Drugstore Rust circle with a "+" sitting on the bottom-right corner of each product photo. It is a sibling of the card link, never inside it. Hover darkens it to Deep Rust and scales it to 1.05. Hidden on sold-out products.

### Back button
`src/components/ui/BackButton.jsx` (`.back-button`): every "Back to …" link above a page title. It shows a stroked SVG chevron and the label in muted text. It is a 44px-tall pill with a -0.5rem left margin, so the chevron lines up with the title below. Hover turns the text dark, tints the pill with the page background and moves the chevron 2px left. It stays neutral, because rust is for the page's main action. Labels carry no arrow character.

### Cards
White, 14px radius, Hairline border and card shadow. Product cards have a square image then 12–16px of text padding. Linked cards get a Drugstore Rust border and a deeper shadow on hover. Sold-out cards drop to 70% opacity with a solid red "Sold Out" pill at the top left.

### Inputs and selects
Card White, Hairline border, 8px radius, 10px × 12px padding, 0.875rem. On focus the border turns Drugstore Rust with a 3px ring of 20% Drugstore Rust. Errors use a Sold-out Red border and a red message below.

### Filter chips
Pills (6px × 14px, 0.875rem weight 500) on one horizontally scrolling row. Inactive: Card White with a Hairline border. Active: solid Drugstore Rust with white text.

### Badges
Pills (4px × 10px, 0.75rem weight 500) tinted by status: pending (amber), fulfilled (green), cancelled (red), expired (grey), and channel badges in WhatsApp Green or Messenger Blue tints.

### Quantity steppers
One component, `.qty-control`: a bordered 8px-radius group with − / value / + and 32px buttons. It is used only in cart rows; the product page has no amount picker and adds one item per tap. Disabled buttons drop to 40% opacity.

### Product page buy bar
`.buy-bar` holds the full-width Add to cart button. Below 768px it is fixed to the bottom of the screen on a white bar with a top border, and the toast moves up above it. From 768px it is not fixed and sits at the end of the info column, after the description. Sold-out products show a message instead of the bar.

### Tables (admin)
In a 14px-radius white container with the card shadow, scrolling sideways when needed. Headers use the Label style on Shelf Paper. Cells are 12px × 16px, 0.875rem, separated by Hairline rules.

### Stacked tables (admin)
`.table--stack` inside `.table-wrap--stack`. From 640px up it is a normal table. Below 640px each row becomes a card. `.stack-thumb` and `.stack-title` cells form the card head. Every other cell needs a `data-label`, shown as an uppercase Label on the left with the value on the right. Wrap multi-part values in one `<span>` so they stay together. `.stack-actions` becomes a footer row: Edit turns into a neutral outline button, and actions get `.row-action` for 44px touch targets.

### Navigation and header
A white bar with a bottom Hairline. On the left, the brand label (uppercase Drugstore Rust, 0.75rem). On the right, the language select, currency select and the cart icon with a pill count badge. Admin adds a row of text nav links in Muted Ink, with the active link in Drugstore Rust.

### Toast
One at a time, centred at the bottom of the screen, up to 28rem wide. Ink background, white text, a green check, the message on one line, and an underlined white action link ("View cart"). It slides up over 0.2s (no motion when reduced motion is on) and closes after 3 seconds.

### Alerts
Error: 10% Sold-out Red background with a 25% red border and red text, 8px radius. Info/empty state: Shelf Paper with a Hairline border, centred Muted Ink text, 14px radius.

## Do's and Don'ts

### Do:
- **Do** keep Drugstore Rust (#d03f24) for actions and the current selection only.
- **Do** let product photos bring the colour; keep surfaces Shelf Paper (#fffbf7) and Card White (#ffffff).
- **Do** use Amber Text (#b45309), not Pending Amber (#f59e0b), for any amber words.
- **Do** design every screen at 375px first; the storefront grid stays at 2 columns on phones.
- **Do** use the existing radii only: 8px for controls, 14px for containers, pill for chips and badges.
- **Do** put the price and the main action right under the product name.
- **Do** confirm cart actions with the toast instead of only changing the badge count.
- **Do** turn admin table rows into stacked cards below 640px, and give row actions at least 44px of height.
- **Do** reuse `.qty-control` (with `--lg` when needed) for every quantity input.

### Don't:
- **Don't** add marketplace clutter: banner carousels, countdown timers, "HOT/SALE" stickers or several badges on one card.
- **Don't** drift into a generic SaaS dashboard look: no blue-grey chrome, gradients or decorative stat cards.
- **Don't** put white text on anything lighter than Drugstore Rust; the old coral (#ff6b4a) failed contrast at 2.82:1.
- **Don't** add a second action colour; Pharmacy Teal is reserved and the WhatsApp/Messenger colours belong to their channels only.
- **Don't** let any admin row (nav links, dashboard tiles, filters) run off the screen edge at 375px.
- **Don't** nest buttons inside links (e.g. inside a product card link); place them as siblings.
- **Don't** introduce a webfont or a new type size outside the hierarchy without updating this file.
- **Don't** use `window.confirm` for destructive actions in new screens; use `ConfirmModal`.
