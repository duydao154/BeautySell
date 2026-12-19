// Purchase-month report: what each month's stock cost and what it has sold for so far.
// Pure: no Supabase, no formatting.
//
// Sales are matched to purchase rows of the same product, oldest first (FIFO). A sale only
// draws on rows bought on or before its date. Units with no such row stay unmatched
// (stock that was on hand before purchases were recorded, or a deleted product).
// A sale is dated by fulfilled_at, else created_at, in the viewer's local time.

function pad(value) {
  return String(value).padStart(2, '0')
}

function localDay(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

function monthStart(key) {
  const [year, month] = key.split('-').map(Number)
  return new Date(year, month - 1, 1)
}

function nextMonth(date) {
  return new Date(date.getFullYear(), date.getMonth() + 1, 1)
}

function monthKey(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}`
}

function monthsBetween(from, to) {
  return (to.getFullYear() - from.getFullYear()) * 12 + to.getMonth() - from.getMonth()
}

function salesFrom(orders) {
  const sales = []
  for (const order of orders) {
    const day = localDay(new Date(order.fulfilled_at ?? order.created_at))
    for (const item of order.order_items ?? []) {
      sales.push({ day, productId: item.product_id, quantity: Number(item.quantity), price: Number(item.price_at_purchase) })
    }
  }
  return sales.sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0))
}

function batchesByProduct(purchases) {
  const byProduct = new Map()
  for (const purchase of purchases) {
    const batch = { ...purchase, left: Number(purchase.quantity) }
    const list = byProduct.get(purchase.product_id) ?? []
    list.push(batch)
    byProduct.set(purchase.product_id, list)
  }
  for (const list of byProduct.values()) {
    list.sort((a, b) =>
      a.purchased_on !== b.purchased_on
        ? (a.purchased_on < b.purchased_on ? -1 : 1)
        : String(a.created_at ?? '').localeCompare(String(b.created_at ?? '')),
    )
  }
  return byProduct
}

export function buildPurchaseMonths(purchases, orders, now = new Date()) {
  const months = new Map()

  function monthFor(key) {
    let month = months.get(key)
    if (!month) {
      month = { key, start: monthStart(key), spent: 0, revenue: 0, bought: 0, sold: 0, products: new Map(), salesByMonth: new Map() }
      months.set(key, month)
    }
    return month
  }

  function productFor(month, batch) {
    let product = month.products.get(batch.product_id)
    if (!product) {
      product = { productId: batch.product_id, name: batch.product?.name ?? null, bought: 0, spent: 0, sold: 0, revenue: 0 }
      month.products.set(batch.product_id, product)
    }
    return product
  }

  for (const purchase of purchases) {
    const month = monthFor(purchase.purchased_on.slice(0, 7))
    const quantity = Number(purchase.quantity)
    const cost = quantity * Number(purchase.unit_cost)
    month.spent += cost
    month.bought += quantity
    const product = productFor(month, purchase)
    product.bought += quantity
    product.spent += cost
  }

  const byProduct = batchesByProduct(purchases)
  let unmatchedUnits = 0
  let unmatchedRevenue = 0

  for (const sale of salesFrom(orders)) {
    let remaining = sale.quantity
    for (const batch of byProduct.get(sale.productId) ?? []) {
      if (remaining === 0 || batch.purchased_on > sale.day) break
      if (batch.left === 0) continue
      const take = Math.min(batch.left, remaining)
      batch.left -= take
      remaining -= take

      const amount = take * sale.price
      const month = months.get(batch.purchased_on.slice(0, 7))
      month.sold += take
      month.revenue += amount
      const product = productFor(month, batch)
      product.sold += take
      product.revenue += amount
      const saleMonth = sale.day.slice(0, 7)
      month.salesByMonth.set(saleMonth, (month.salesByMonth.get(saleMonth) ?? 0) + amount)
    }
    if (remaining > 0) {
      unmatchedUnits += remaining
      unmatchedRevenue += remaining * sale.price
    }
  }

  const thisMonth = new Date(now.getFullYear(), now.getMonth(), 1)
  const result = [...months.values()]
    .sort((a, b) => (a.key < b.key ? -1 : 1))
    .map((month) => {
      const timeline = []
      let running = 0
      let paidBack = null
      for (let d = month.start; d <= thisMonth; d = nextMonth(d)) {
        running += month.salesByMonth.get(monthKey(d)) ?? 0
        timeline.push({ start: d, total: running })
        if (paidBack == null && month.spent > 0 && running >= month.spent) paidBack = d
      }
      return {
        key: month.key,
        start: month.start,
        spent: month.spent,
        revenue: month.revenue,
        profit: month.revenue - month.spent,
        bought: month.bought,
        sold: month.sold,
        products: [...month.products.values()].sort((a, b) => b.spent - a.spent),
        timeline,
        paidBack,
        monthsToPayBack: paidBack ? monthsBetween(month.start, paidBack) : null,
      }
    })

  return { months: result, unmatchedUnits, unmatchedRevenue }
}

// Round a chart maximum up to a round step (1, 1.5, 2, 2.5, 3, 4, 5, 6 or 8) times a power of ten.
export function niceCeil(value) {
  if (!(value > 0)) return 100
  const magnitude = 10 ** Math.floor(Math.log10(value))
  for (const step of [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) {
    if (step * magnitude >= value) return step * magnitude
  }
  return 10 * magnitude
}
