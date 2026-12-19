// Revenue over time from fulfilled orders. Pure: no Supabase, no formatting.
// An order is dated by fulfilled_at, else created_at, in the viewer's local time.

const PERIODS = {
  7: { buckets: 7, days: 1 },
  30: { buckets: 30, days: 1 },
  90: { buckets: 13, days: 7 },
}

function startOfDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

function addDays(date, days) {
  const next = new Date(date)
  next.setDate(next.getDate() + days)
  return next
}

function config(period) {
  const found = PERIODS[period]
  if (!found) throw new Error(`Unknown revenue period: ${period}`)
  return found
}

// First day of the current window; the window ends after today.
function windowStart(period, now) {
  const { buckets, days } = config(period)
  return addDays(startOfDay(now), -(buckets * days - 1))
}

// Earliest date the fetch needs: the current window plus the same length before it.
export function periodStart(period, now = new Date()) {
  const { buckets, days } = config(period)
  return addDays(windowStart(period, now), -buckets * days)
}

function orderTotal(order) {
  return (order.order_items ?? []).reduce(
    (sum, item) => sum + Number(item.quantity) * Number(item.price_at_purchase),
    0,
  )
}

export function buildRevenueSeries(orders, period, now = new Date()) {
  const { buckets: count, days } = config(period)
  const start = windowStart(period, now)
  const end = addDays(startOfDay(now), 1)
  const previousStart = addDays(start, -count * days)

  const buckets = Array.from({ length: count }, (_, index) => ({
    start: addDays(start, index * days),
    total: 0,
  }))
  let previousTotal = 0

  for (const order of orders) {
    const when = new Date(order.fulfilled_at ?? order.created_at)
    const amount = orderTotal(order)
    if (when >= previousStart && when < start) {
      previousTotal += amount
      continue
    }
    if (when < start || when >= end) continue
    for (let index = count - 1; index >= 0; index -= 1) {
      if (when >= buckets[index].start) {
        buckets[index].total += amount
        break
      }
    }
  }

  const total = buckets.reduce((sum, bucket) => sum + bucket.total, 0)
  const deltaPct = previousTotal > 0 ? Math.round(((total - previousTotal) / previousTotal) * 100) : null

  return { buckets, total, previousTotal, deltaPct, days }
}
