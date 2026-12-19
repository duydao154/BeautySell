// Run: node scripts/checks/dashboard.test.mjs src/utils/dashboard.js
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
const { summarizeStock, summarizeOrders } = await import(pathToFileURL(process.argv[2]).href)

// Stock: value at sale price, cost, by category, low stock = exactly 1 free unit
const products = [
  { id: 'a', name: 'A', price: '10', quantity: 3, reserved_quantity: 1, status: 'available', cost_price: '4', category: { name: 'Skincare' } },
  { id: 'b', name: 'B', price: 50, quantity: 1, reserved_quantity: 0, status: 'available', cost_price: null, category: null },
  { id: 'c', name: 'C', price: 80, quantity: 2, reserved_quantity: 1, status: 'available', cost_price: 30, category: { name: 'Skincare' } },
  { id: 'd', name: 'D', price: 5, quantity: 0, reserved_quantity: 0, status: 'sold_out', cost_price: 2, category: { name: 'Haircare' } },
]
const stock = summarizeStock(products)
assert.equal(stock.units, 6)
assert.equal(stock.value, 3 * 10 + 50 + 2 * 80)
assert.equal(stock.cost, 3 * 4 + 2 * 30, 'unknown cost counts as 0')
assert.equal(stock.reserved, 2)
assert.deepEqual(stock.byCategory.map((c) => [c.name, c.value, c.cost]), [['Skincare', 190, 72], [null, 50, 0]])
assert.deepEqual(stock.lowStock.map((p) => p.id), ['c', 'b'], 'free === 1, highest price first')
assert.equal(stock.lowCount, 2)

// Orders: status counts and 30-day revenue from fulfilled only; top products by units sold
const now = new Date(2026, 11, 19, 12)
const o = (status, daysAgo, items) => ({ status, created_at: new Date(2026, 11, 19 - daysAgo, 10).toISOString(), fulfilled_at: status === 'fulfilled' ? new Date(2026, 11, 19 - daysAgo, 11).toISOString() : null, order_items: items })
const it = (id, name, qty, price) => ({ quantity: qty, price_at_purchase: price, product_id: id, products: name ? { name } : null })
const orders = [
  o('fulfilled', 1, [it('a', 'A', 2, 10), it('c', 'C', 1, 80)]),
  o('fulfilled', 3, [it('a', 'A', 1, 10)]),
  o('pending', 0, [it('b', 'B', 1, 50)]),
  o('expired', 5, [it('c', 'C', 5, 80)]),
  o('fulfilled', 40, [it('c', 'C', 9, 80)]),
  o('fulfilled', 2, [it('x', null, 1, 7)]),
]
const sum = summarizeOrders(orders, now, 30)
assert.deepEqual(sum.statusCounts, { fulfilled: 3, pending: 1, expired: 1, cancelled: 0 })
assert.equal(sum.total, 5)
assert.equal(sum.revenue, 2 * 10 + 80 + 10 + 7)
assert.deepEqual(sum.topProducts.map((p) => [p.name, p.units]), [['A', 3], ['C', 1], [null, 1]])

console.log('PASS dashboard summaries')
