import { supabase, unwrap } from '@/utils/supabaseClient'

/**
 * Records a sale made outside the app as a fulfilled order and takes the units off stock.
 * @param {{ shopId: string, soldOn: string, customerName: string, lines: { productId: string, quantity: number, price: number }[] }} sale
 *   `soldOn` is 'YYYY-MM-DD'.
 * @returns {Promise<string>} the order reference
 */
export async function createOfflineSale({ shopId, soldOn, customerName, lines }) {
  return unwrap(
    await supabase.rpc('create_offline_order', {
      p_shop_id: shopId,
      p_sold_on: soldOn,
      p_customer_name: customerName,
      p_items: lines.map(({ productId, quantity, price }) => ({ product_id: productId, quantity, price })),
      // The server decides "today" and the back-dated sale time in the owner's zone, not UTC.
      p_time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
    }),
  )
}

/** Cancels an outside sale and puts its units back into stock. */
export async function cancelOfflineSale(orderId) {
  unwrap(await supabase.rpc('cancel_offline_order', { p_order_id: orderId }))
}
