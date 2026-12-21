/** Units that can be sold right now: stock minus units held by pending orders. */
export function freeStock(product) {
  return Math.max((product.quantity ?? 0) - (product.reserved_quantity ?? 0), 0)
}

/** Parses a typed price ("12", "12.5", "12,50"). Returns null unless it is >= 0 with at most 2 decimals. */
export function parsePrice(text) {
  const normalized = String(text ?? '').trim().replace(',', '.')
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return null
  return Number(normalized)
}

/** Sum in cents, so totals don't drift (0.1 + 0.2). */
export function sumMoney(values) {
  return values.reduce((total, value) => total + Math.round(value * 100), 0) / 100
}

/** Today as 'YYYY-MM-DD' in the device's time zone. */
export function todayIso() {
  const now = new Date()
  const pad = (value) => String(value).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

/** Typed quantity clamped to 1..max, or null while the field is empty or not a number. */
export function clampQuantity(text, max) {
  const parsed = Number.parseInt(String(text ?? '').trim(), 10)
  if (Number.isNaN(parsed)) return null
  return Math.min(Math.max(parsed, 1), max)
}

/** Price for a line: the typed price, the app price when left blank, or null when invalid. */
export function effectivePrice(priceText, appPrice) {
  if (String(priceText ?? '').trim() === '') return appPrice
  return parsePrice(priceText)
}

/** Why the − / ＋ buttons can't be used: 'minimum' (already 1), 'stock' (no more free units), or null. */
export function stepperBlock(quantity, freeQty) {
  return {
    decrease: quantity <= 1 ? 'minimum' : null,
    increase: quantity >= freeQty ? 'stock' : null,
  }
}
