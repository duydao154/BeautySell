/** Units that can be sold right now: stock minus units held by pending orders. */
export function freeStock(product) {
  return Math.max((product.quantity ?? 0) - (product.reserved_quantity ?? 0), 0)
}
