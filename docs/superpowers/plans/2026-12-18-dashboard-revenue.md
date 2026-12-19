# Dashboard Revenue Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Show a revenue total and a revenue-over-time chart, with 7 / 30 / 90-day period buttons, on the admin dashboard.

**Architecture:**
- The data comes from fulfilled orders, read through the existing owner-only RLS on `orders` / `order_items`. There is no new migration or RPC.
- Revenue = sum of `quantity × price_at_purchase`, dated by `coalesce(fulfilled_at, created_at)`. This is the same rule as `ai_sales_summary`.
- Bucketing is a pure JS helper, and the chart is hand-built SVG with no chart library. Mockup: https://claude.ai/artifact/WBe5mYHJEwh1yFm3fgNRMT (Revenue card only).

**Tech Stack:** React 19, supabase-js, Tailwind 4, inline SVG.

**Spec:** chat on 2026-12-18: "build only the revenue part" of the dashboard mockup.

## Global Constraints
- Periods are 7 and 30 days bucketed by day, and 90 days bucketed by week (13 buckets). The last bucket is today, in local time.
- Status `fulfilled` only. Money is EUR, formatted through `formatPrice`.
- The comparison line shows "+N% vs previous period" over the same-length window before. When the previous period is 0, it shows "No sales in the previous period".
- Today the shop has 0 fulfilled orders. The empty state shows "No sales in this period yet" and a flat zero line, never a fake series.
- UI copy goes in both `en.js` and `vi.js`, under a new `dashboard` section.
- Line color `#e8512f` (app primary dark) with a 10% area fill. Hover or focus on a point shows a tooltip with the date and amount.

## Review Focus
1. **Order dates:** an order fulfilled at 23:30 local time lands on that local day, not the UTC day.
2. **Missing fulfilled_at:** an order with `fulfilled_at` null is dated by its `created_at`.
3. **Empty period:** no NaN, an `Infinity%` delta, or a divide-by-zero in the y-axis.
4. **Other statuses:** a cancelled, expired or pending order never counts.
5. **Many orders:** the query is limited to `[from, to)` server-side, so the request stays small.

---

### Task 1: Revenue data and bucketing

**Files:** Create `src/utils/revenue.js`. Modify `src/utils/orders.js`.

**Interfaces:**
- `fetchFulfilledOrders(fromIso: string)` → `[{ fulfilled_at, created_at, order_items: [{ quantity, price_at_purchase }] }]`
  - The query is `.eq('status','fulfilled')` with `.or('fulfilled_at.gte.<from>,and(fulfilled_at.is.null,created_at.gte.<from>)')`.
- `buildRevenueSeries(orders, period: '7'|'30'|'90', now: Date)` → `{ buckets: [{ start: Date, label: string, total: number }], total, previousTotal, deltaPct: number|null }`
  - It needs twice the period of data so it can compute `previousTotal`, so the fetch reads `from = now − 2 × period`.

- [ ] Step 1: node assertion script (same style as `summarizePurchases`), for period `'7'`:
  - an order on today at 23:30 local → last bucket
  - a cancelled order → not passed in (the filter is in the query)
  - `fulfilled_at` null → dated by `created_at`
  - an empty list → `total 0`, `deltaPct null`
  - previous 100, current 112 → `deltaPct 12`
- [ ] Step 2: implement the helper and the fetch, then run the assertions until they pass.
- [ ] Step 3: commit `add revenue series helper`.

### Task 2: Revenue card on the dashboard

**Files:**
- Create `src/components/dashboard/RevenueCard.jsx` and `src/components/dashboard/RevenueChart.jsx`.
- Modify `src/pages/AdminDashboard.jsx`, `src/i18n/messages/en.js`, `src/i18n/messages/vi.js` and `src/theme/theme.css`.

**Interfaces:**
- `<RevenueChart buckets />`:
  - SVG with `viewBox` 600×200 and `preserveAspectRatio="none"`.
  - y-axis ticks at 0, ½ and max; the max is rounded up to 50 (or 200 above 400). When everything is zero the max is 50.
  - hover/focus hit columns, a crosshair, a dot and a tooltip.
  - `role="img"` with an `aria-label` that gives the period and total.
- `<RevenueCard />`:
  - holds the period state (default `'30'`) and the fetch, with loading, error and empty states.
  - KPI: total plus delta.
  - period buttons use `aria-pressed`.
- i18n `dashboard.{revenue, revenueCaption7, revenueCaption30, revenueCaption90, period7, period30, period90, vsPrevious, noPrevious, noSales, loading}`.

- [ ] Step 1: build the components and place the card between the subtitle and the existing shortcut links.
- [ ] Step 2: verify.
  - `npx eslint src` and `npm run build` give 0 errors.
  - In the browser as Beauty Shop at `/admin`: the card shows €0 and the empty state.
  - Each period button works, and there are no console errors.
- [ ] Step 3: commit `add revenue chart to admin dashboard`.

## Out of scope
- Stock value, the category chart, purchase spend, top products, low stock and orders-by-status from the mockup.
