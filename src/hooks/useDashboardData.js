import { useEffect, useState } from 'react'
import { useI18n } from '@/i18n/useI18n'
import { monthlySpend, summarizeOrders, summarizeStock, windowStartDate } from '@/utils/dashboard'
import { fetchRecentOrders } from '@/utils/orders'
import { fetchDashboardProducts, fetchPurchaseSpend } from '@/utils/products'

const ORDER_DAYS = 30

export function useDashboardData(shopId) {
  const { mapError } = useI18n()
  const [state, setState] = useState({ loading: true, error: '', stock: null, orders: null, months: [] })

  useEffect(() => {
    let cancelled = false
    const now = new Date()

    Promise.all([
      fetchDashboardProducts(shopId),
      fetchRecentOrders(shopId, windowStartDate(now, ORDER_DAYS)),
      fetchPurchaseSpend(shopId),
    ])
      .then(([products, orders, purchases]) => {
        if (cancelled) return
        setState({
          loading: false,
          error: '',
          stock: summarizeStock(products),
          orders: summarizeOrders(orders, now, ORDER_DAYS),
          months: monthlySpend(purchases, now),
        })
      })
      .catch((error) => {
        if (!cancelled) setState({ loading: false, error: mapError(error), stock: null, orders: null, months: [] })
      })

    return () => {
      cancelled = true
    }
  }, [shopId, mapError])

  return state
}
