import assert from 'node:assert/strict'
import { test } from 'node:test'
import { summarizeOrders } from '../src/utils/dashboard.js'

const now = new Date(2026, 11, 21, 15, 0)
const item = { product_id: 'p1', quantity: 1, price_at_purchase: 10, products: { name: 'P1' } }

test('back-dated sale outside the window is not counted as revenue', () => {
  const orders = [
    { status: 'fulfilled', created_at: new Date(2026, 11, 21, 9).toISOString(), fulfilled_at: new Date(2026, 10, 1, 12).toISOString(), order_items: [item] },
  ]
  const summary = summarizeOrders(orders, now, 30)
  assert.equal(summary.revenue, 0)
  assert.deepEqual(summary.topProducts, [])
})

test('back-dated sale inside the window counts as revenue', () => {
  const orders = [
    { status: 'fulfilled', created_at: new Date(2026, 11, 21, 9).toISOString(), fulfilled_at: new Date(2026, 11, 10, 12).toISOString(), order_items: [item] },
  ]
  assert.equal(summarizeOrders(orders, now, 30).revenue, 10)
})

test('app order without fulfilled_at is dated by created_at', () => {
  const orders = [{ status: 'fulfilled', created_at: new Date(2026, 11, 20).toISOString(), fulfilled_at: null, order_items: [item] }]
  assert.equal(summarizeOrders(orders, now, 30).revenue, 10)
})
