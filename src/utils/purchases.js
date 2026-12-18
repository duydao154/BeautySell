import { INTL_LOCALES } from '@/i18n/messages'
import { getLocale } from '@/i18n/runtime'

export function summarizePurchases(purchases = []) {
  if (purchases.length === 0) {
    return { count: 0, units: 0, minCost: null, maxCost: null, costChanged: false }
  }

  const costs = purchases.map((purchase) => Number(purchase.unit_cost))
  const minCost = Math.min(...costs)
  const maxCost = Math.max(...costs)

  return {
    count: purchases.length,
    units: purchases.reduce((sum, purchase) => sum + purchase.quantity, 0),
    minCost,
    maxCost,
    costChanged: minCost !== maxCost,
  }
}

export function getMargin(price, cost) {
  if (cost == null || price == null) return null

  const amount = Number(price) - Number(cost)
  const percent = price > 0 ? Math.round((amount / price) * 100) : null

  return { amount, percent }
}

// purchased_on is a plain date ("2026-11-21"); build it in local time so it never shifts a day.
export function formatPurchaseDate(value) {
  const [year, month, day] = value.split('-').map(Number)

  return new Intl.DateTimeFormat(INTL_LOCALES[getLocale()], { dateStyle: 'medium' }).format(
    new Date(year, month - 1, day),
  )
}
