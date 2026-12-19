// Run: node scripts/checks/purchaseMonths.test.mjs src/utils/purchaseMonths.js
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
const { buildPurchaseMonths, niceCeil } = await import(pathToFileURL(process.argv[2]).href)

const p = (product_id, purchased_on, quantity, unit_cost, name = product_id.toUpperCase()) => ({
  product_id, purchased_on, quantity, unit_cost: String(unit_cost), created_at: `${purchased_on}T08:00:00Z`, product: { name },
})
const sale = (y, m, d, items) => ({
  fulfilled_at: new Date(y, m - 1, d, 23, 30).toISOString(),
  created_at: new Date(y, m - 1, d, 9).toISOString(),
  order_items: items.map(([product_id, quantity, price]) => ({ product_id, quantity, price_at_purchase: String(price) })),
})
const now = new Date(2026, 11, 19, 12)

const purchases = [
  p('a', '2026-04-10', 3, 4),
  p('a', '2026-06-02', 5, 5),
  p('b', '2026-04-20', 2, 10),
  p('c', '2026-10-01', 1, 30),
]
const orders = [
  // Before b was bought: b cannot be matched; a draws on April.
  sale(2026, 4, 15, [['a', 2, 10], ['b', 1, 25]]),
  // a: 1 left in April, then 2 from June (June row is dated before this sale).
  sale(2026, 7, 1, [['a', 3, 12]]),
  // b: both April units. Deleted product (null id) is unmatched.
  sale(2026, 8, 5, [['b', 2, 25], [null, 1, 7]]),
  // c sells in December, 23:30 local time stays on the local day.
  sale(2026, 12, 1, [['c', 1, 80]]),
]

const { months, unmatchedUnits, unmatchedRevenue } = buildPurchaseMonths(purchases, orders, now)

assert.deepEqual(months.map((m) => m.key), ['2026-04', '2026-06', '2026-10'], 'only months with purchases, oldest first')

const [apr, jun, oct] = months
assert.equal(apr.spent, 3 * 4 + 2 * 10)
assert.equal(apr.bought, 5)
assert.equal(apr.sold, 2 + 1 + 2)
assert.equal(apr.revenue, 2 * 10 + 1 * 12 + 2 * 25)
assert.equal(apr.profit, apr.revenue - apr.spent)
assert.deepEqual(apr.products.map((x) => [x.name, x.bought, x.sold]), [['B', 2, 2], ['A', 3, 3]], 'products by spend, highest first')

assert.equal(jun.spent, 25)
assert.equal(jun.sold, 2)
assert.equal(jun.revenue, 24)
assert.equal(jun.paidBack, null)
assert.equal(jun.monthsToPayBack, null)

assert.equal(oct.revenue, 80)
assert.equal(oct.timeline.length, 3, 'Oct, Nov, Dec')
assert.deepEqual(oct.timeline.map((t) => t.total), [0, 0, 80])
assert.equal(oct.monthsToPayBack, 2)

// April: 20 in Apr, +12 in Jul (32 = spent), +50 in Aug. Paid back in July, 3 months after.
assert.equal(apr.timeline[0].total, 20)
assert.equal(apr.timeline[3].total, 32)
assert.equal(apr.paidBack.getMonth(), 6)
assert.equal(apr.monthsToPayBack, 3)
assert.equal(apr.timeline.at(-1).total, apr.revenue)

assert.equal(unmatchedUnits, 1 + 1, 'b before purchase + deleted product')
assert.equal(unmatchedRevenue, 25 + 7)

// More sold than bought: the extra units are unmatched.
const over = buildPurchaseMonths([p('a', '2026-04-10', 1, 4)], [sale(2026, 5, 1, [['a', 3, 10]])], now)
assert.equal(over.months[0].sold, 1)
assert.equal(over.unmatchedUnits, 2)

// No data
assert.deepEqual(buildPurchaseMonths([], [], now), { months: [], unmatchedUnits: 0, unmatchedRevenue: 0 })

assert.equal(niceCeil(0), 100)
assert.equal(niceCeil(1840), 2000)
assert.equal(niceCeil(2350), 2500)
assert.equal(niceCeil(2960), 3000)
assert.equal(niceCeil(500), 500)

console.log('purchaseMonths: ok')
