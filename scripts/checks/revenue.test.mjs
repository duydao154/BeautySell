// Run: node scripts/checks/revenue.test.mjs src/utils/revenue.js
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
const { buildRevenueSeries, periodStart } = await import(pathToFileURL(process.argv[2]).href)

const now = new Date(2026, 11, 19, 10, 0)           // 19 Dec 2026, 10:00 local
const order = (date, items, created) => ({ fulfilled_at: date && date.toISOString(), created_at: (created ?? date).toISOString(), order_items: items })

// late-evening order lands on its local day (today = last bucket)
let s = buildRevenueSeries([order(new Date(2026, 11, 19, 23, 30), [{ quantity: 2, price_at_purchase: 10 }])], '7', now)
assert.equal(s.buckets.length, 7)
assert.equal(s.buckets[6].total, 20, 'late order in today bucket')
assert.equal(s.total, 20)

// order just after local midnight belongs to the next day
s = buildRevenueSeries([order(new Date(2026, 11, 18, 0, 5), [{ quantity: 1, price_at_purchase: 7.5 }])], '7', now)
assert.equal(s.buckets[5].total, 7.5)

// missing fulfilled_at falls back to created_at
s = buildRevenueSeries([order(null, [{ quantity: 1, price_at_purchase: 5 }], new Date(2026, 11, 17, 12))], '7', now)
assert.equal(s.buckets[4].total, 5)

// empty → zeros, no delta
s = buildRevenueSeries([], '30', now)
assert.equal(s.buckets.length, 30)
assert.equal(s.total, 0); assert.equal(s.previousTotal, 0); assert.equal(s.deltaPct, null)
assert.ok(s.buckets.every((b) => b.total === 0))

// previous period 100, current 112 → +12
s = buildRevenueSeries([
  order(new Date(2026, 11, 10, 12), [{ quantity: 1, price_at_purchase: 100 }]),  // previous 7-day window
  order(new Date(2026, 11, 16, 12), [{ quantity: 1, price_at_purchase: 112 }]),  // current window
], '7', now)
assert.equal(s.previousTotal, 100); assert.equal(s.total, 112); assert.equal(s.deltaPct, 12)

// orders outside both windows ignored
s = buildRevenueSeries([order(new Date(2026, 10, 1), [{ quantity: 1, price_at_purchase: 999 }])], '7', now)
assert.equal(s.total + s.previousTotal, 0)

// 90 days → 13 weekly buckets ending today, numeric strings tolerated
s = buildRevenueSeries([order(new Date(2026, 11, 19, 9), [{ quantity: 3, price_at_purchase: '4.10' }])], '90', now)
assert.equal(s.buckets.length, 13)
assert.equal(Math.round(s.buckets[12].total * 100), 1230)

// periodStart covers current + previous window (for the fetch)
assert.equal(periodStart('7', now).getTime(), new Date(2026, 11, 6).getTime())
assert.equal(periodStart('90', now).getTime(), new Date(2026, 5, 21).getTime())
console.log('PASS revenue series')
