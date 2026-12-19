import { useEffect, useMemo, useState } from 'react'
import PurchasesTable from '@/components/purchases/PurchasesTable'
import { useShop } from '@/hooks/useShop'
import { useI18n } from '@/i18n/useI18n'
import { fetchPurchaseOverview } from '@/utils/products'
import { summarizePurchases } from '@/utils/purchases'

export default function AdminPurchases() {
  const { t, mapError } = useI18n()
  const { shopId } = useShop()
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')

  useEffect(() => {
    let cancelled = false

    async function load() {
      setLoading(true)
      setError('')

      try {
        const data = await fetchPurchaseOverview(shopId)
        if (!cancelled) setProducts(data)
      } catch (queryError) {
        if (!cancelled) {
          setError(mapError(queryError))
          setProducts([])
        }
      }

      if (!cancelled) setLoading(false)
    }

    load()
    return () => {
      cancelled = true
    }
  }, [shopId, mapError])

  const totals = useMemo(() => {
    let lines = 0
    let units = 0
    let costChanged = 0

    for (const product of products) {
      const summary = summarizePurchases(product.purchases)
      lines += summary.count
      units += summary.units
      if (summary.costChanged) costChanged += 1
    }

    return { lines, units, products: products.length, costChanged }
  }, [products])

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return products

    return products.filter(
      (product) =>
        product.name.toLowerCase().includes(needle) || (product.ean ?? '').includes(needle),
    )
  }, [products, query])

  if (loading) {
    return <p className="text-sm text-muted">{t('purchases.loading')}</p>
  }

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="page-title">{t('purchases.title')}</h1>
          <p className="mt-1 text-sm text-muted">{t('purchases.subtitle')}</p>
        </div>
        <input
          id="purchase-search"
          type="search"
          className="input purchase-search"
          placeholder={t('purchases.search')}
          aria-label={t('purchases.search')}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </div>

      {error && (
        <div role="alert" className="alert-error mb-4">
          {error}
        </div>
      )}

      {error ? null : products.length === 0 ? (
        <p className="text-sm text-muted">{t('purchases.empty')}</p>
      ) : (
        <>
          <div className="mb-5 grid grid-cols-2 gap-3 sm:flex sm:flex-wrap">
            <Stat label={t('purchases.receiptLines')} value={totals.lines} />
            <Stat label={t('purchases.unitsBought')} value={totals.units} />
            <Stat label={t('purchases.products')} value={totals.products} />
            <Stat label={t('purchases.costChanged')} value={totals.costChanged} />
          </div>
          {visible.length === 0 ? (
            <p className="text-sm text-muted">{t('purchases.noMatch')}</p>
          ) : (
            <PurchasesTable products={visible} />
          )}
        </>
      )}
    </div>
  )
}

function Stat({ label, value }) {
  return (
    <div className="purchase-stat">
      <div className="text-xs text-muted">{label}</div>
      <div className="purchase-stat__value">{value}</div>
    </div>
  )
}
