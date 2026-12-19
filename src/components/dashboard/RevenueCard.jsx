import { useEffect, useMemo, useState } from 'react'
import RevenueChart from '@/components/dashboard/RevenueChart'
import { INTL_LOCALES } from '@/i18n/messages'
import { getLocale } from '@/i18n/runtime'
import { useShop } from '@/hooks/useShop'
import { useI18n } from '@/i18n/useI18n'
import { formatPrice } from '@/utils/format'
import { fetchFulfilledOrders } from '@/utils/orders'
import { buildRevenueSeries, periodStart } from '@/utils/revenue'

const PERIODS = ['7', '30', '90']

export default function RevenueCard() {
  const { t, mapError } = useI18n()
  const { shopId } = useShop()
  const [period, setPeriod] = useState('30')
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false

    async function load() {
      setLoading(true)
      setError('')
      try {
        const data = await fetchFulfilledOrders(shopId, periodStart(period))
        if (!cancelled) setOrders(data)
      } catch (queryError) {
        if (!cancelled) {
          setError(mapError(queryError))
          setOrders([])
        }
      }
      if (!cancelled) setLoading(false)
    }

    load()
    return () => {
      cancelled = true
    }
  }, [shopId, period, mapError])

  const series = useMemo(() => buildRevenueSeries(orders, period), [orders, period])

  const labels = useMemo(() => {
    const format = new Intl.DateTimeFormat(INTL_LOCALES[getLocale()], { day: 'numeric', month: 'short' })
    return series.buckets.map((bucket) =>
      series.days === 7 ? t('dashboard.weekOf', { date: format.format(bucket.start) }) : format.format(bucket.start),
    )
  }, [series, t])

  const caption = t(`dashboard.revenueCaption${period}`)
  let deltaText = t('dashboard.noPrevious')
  let deltaClass = 'text-muted'
  if (series.deltaPct != null) {
    const sign = series.deltaPct > 0 ? '+' : ''
    deltaText = t('dashboard.vsPrevious', { pct: `${sign}${series.deltaPct}` })
    deltaClass = series.deltaPct >= 0 ? 'revenue-card__delta--up' : 'revenue-card__delta--down'
  }

  return (
    <section className="card revenue-card" aria-labelledby="revenue-title">
      <div className="revenue-card__head">
        <div>
          <h2 id="revenue-title" className="revenue-card__title">
            {t('dashboard.revenue')}
          </h2>
          <p className="text-sm text-muted">{caption}</p>
        </div>
        <div className="revenue-card__periods" role="group" aria-label={t('dashboard.period')}>
          {PERIODS.map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={period === value}
              className={`revenue-card__period${period === value ? ' revenue-card__period--active' : ''}`}
              onClick={() => setPeriod(value)}
            >
              {t(`dashboard.period${value}`)}
            </button>
          ))}
        </div>
      </div>

      {error ? (
        <div role="alert" className="alert-error">
          {error}
        </div>
      ) : (
        <>
          <div className="revenue-card__kpi">
            <span className="revenue-card__total">{loading ? t('common.emDash') : formatPrice(series.total)}</span>
            {!loading && <span className={`text-sm ${deltaClass}`}>{deltaText}</span>}
          </div>
          {loading ? (
            <p className="text-sm text-muted">{t('dashboard.loading')}</p>
          ) : (
            <>
              <RevenueChart
                buckets={series.buckets}
                labels={labels}
                ariaLabel={t('dashboard.chartLabel', { caption, total: formatPrice(series.total) })}
              />
              {series.total === 0 && <p className="text-sm text-muted">{t('dashboard.noSales')}</p>}
            </>
          )}
        </>
      )}
    </section>
  )
}
