// Pure summaries for the admin dashboard. No Supabase, no formatting.

const STATUSES = ['fulfilled', 'pending', 'expired', 'cancelled']

function startOfDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

export function windowStartDate(now, days) {
  const start = startOfDay(now)
  start.setDate(start.getDate() - (days - 1))
  return start
}

export function summarizeStock(products) {
  let units = 0
  let value = 0
  let cost = 0
  let reserved = 0
  const categories = new Map()
  const low = []

  for (const product of products) {
    const quantity = Number(product.quantity) || 0
    const price = Number(product.price) || 0
    const unitCost = product.cost_price == null ? 0 : Number(product.cost_price)
    const name = product.category?.name ?? null
    units += quantity
    value += quantity * price
    cost += quantity * unitCost
    reserved += Number(product.reserved_quantity) || 0

    const entry = categories.get(name) ?? { name, value: 0, cost: 0 }
    entry.value += quantity * price
    entry.cost += quantity * unitCost
    categories.set(name, entry)

    if (quantity - (Number(product.reserved_quantity) || 0) === 1) low.push(product)
  }

  low.sort((a, b) => Number(b.price) - Number(a.price))

  return {
    units,
    value,
    cost,
    reserved,
    byCategory: [...categories.values()].filter((c) => c.value > 0).sort((a, b) => b.value - a.value),
    lowStock: low.slice(0, 5),
    lowCount: low.length,
  }
}

export function summarizeOrders(orders, now, days = 30) {
  const start = windowStartDate(now, days)
  const statusCounts = Object.fromEntries(STATUSES.map((status) => [status, 0]))
  const products = new Map()
  let total = 0
  let revenue = 0

  for (const order of orders) {
    if (new Date(order.created_at) < start) continue
    total += 1
    if (order.status in statusCounts) statusCounts[order.status] += 1
    if (order.status !== 'fulfilled') continue

    for (const item of order.order_items ?? []) {
      const amount = Number(item.quantity) * Number(item.price_at_purchase)
      revenue += amount
      const key = item.product_id ?? 'deleted'
      const entry = products.get(key) ?? { id: item.product_id, name: item.products?.name ?? null, units: 0, revenue: 0 }
      entry.units += Number(item.quantity)
      entry.revenue += amount
      products.set(key, entry)
    }
  }

  const topProducts = [...products.values()]
    .sort((a, b) => b.units - a.units || b.revenue - a.revenue)
    .slice(0, 5)

  return { statusCounts, total, revenue, topProducts }
}

export function monthlySpend(purchases, now, maxMonths = 12) {
  if (purchases.length === 0) return []

  const first = purchases.reduce((min, p) => (p.purchased_on < min ? p.purchased_on : min), purchases[0].purchased_on)
  const [firstYear, firstMonth] = first.split('-').map(Number)
  let start = new Date(firstYear, firstMonth - 1, 1)
  const earliest = new Date(now.getFullYear(), now.getMonth() - (maxMonths - 1), 1)
  if (start < earliest) start = earliest

  const months = []
  for (let d = new Date(start); d <= now; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) {
    months.push({ start: d, key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, paid: 0, rrp: 0 })
  }
  const byKey = new Map(months.map((m) => [m.key, m]))

  for (const purchase of purchases) {
    const month = byKey.get(purchase.purchased_on.slice(0, 7))
    if (!month) continue
    const quantity = Number(purchase.quantity)
    month.paid += quantity * Number(purchase.unit_cost)
    month.rrp += quantity * (purchase.unit_rrp == null ? 0 : Number(purchase.unit_rrp))
  }

  return months
}
