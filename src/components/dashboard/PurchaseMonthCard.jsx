import { useEffect, useMemo, useState } from 'react'
import { useShop } from '@/hooks/useShop'
import { INTL_LOCALES } from '@/i18n/messages'
import { getLocale } from '@/i18n/runtime'
import { useI18n } from '@/i18n/useI18n'
import { formatPrice } from '@/utils/format'
import { fetchFulfilledSales } from '@/utils/orders'
import { fetchPurchaseBatches } from '@/utils/products'
import { buildPurchaseMonths, niceCeil } from '@/utils/purchaseMonths'

const CHART_HEIGHT = 200

function signed(amount) {
  return `${amount >= 0 ? '+' : '−'}${formatPrice(Math.abs(amount))}`
}

function profitClass(amount) {
  return amount >= 0 ? 'pm-up' : 'pm-down'
}

async function loadReport(shopId) {
  const purchases = await fetchPurchaseBatches(shopId)
  if (purchases.length === 0) return buildPurchaseMonths([], [])
  const first = purchases.reduce((min, p) => (p.purchased_on < min ? p.purchased_on : min), purchases[0].purchased_on)
  const [year, month, day] = first.split('-').map(Number)
  const orders = await fetchFulfilledSales(shopId, new Date(year, month - 1, day))
  return buildPurchaseMonths(purchases, orders)
}

export default function PurchaseMonthCard() {
  const { t, mapError } = useI18n()
  const { shopId } = useShop()
  const [report, setReport] = useState(null)
  const [error, setError] = useState('')
  const [pickedKey, setPickedKey] = useState(null)

  useEffect(() => {
    let cancelled = false
    loadReport(shopId)
      .then((data) => {
        if (!cancelled) setReport(data)
      })
      .catch((queryError) => {
        if (!cancelled) setError(mapError(queryError))
      })
    return () => {
      cancelled = true
    }
  }, [shopId, mapError])

  const locale = INTL_LOCALES[getLocale()]
  const formats = useMemo(
    () => ({
      long: new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }),
      short: new Intl.DateTimeFormat(locale, { month: 'short' }),
    }),
    [locale],
  )

  const months = report?.months ?? []
  const month = months.find((m) => m.key === pickedKey) ?? months.at(-1) ?? null

  let body
  if (error) {
    body = (
      <div role="alert" className="alert-error">
        {error}
      </div>
    )
  } else if (!report) {
    body = <p className="text-sm text-muted">{t('dashboard.loadingPurchaseMonths')}</p>
  } else if (!month) {
    body = <p className="text-sm text-muted">{t('dashboard.noPurchases')}</p>
  } else {
    body = <MonthReport month={month} months={months} report={report} formats={formats} onPick={setPickedKey} t={t} />
  }

  return (
    <section className="card dash-card" aria-labelledby="pm-title">
      <div>
        <h2 id="pm-title" className="dash-card__title">
          {t('dashboard.purchaseMonths')}
        </h2>
        <p className="text-sm text-muted">{t('dashboard.purchaseMonthsNote')}</p>
      </div>
      {body}
    </section>
  )
}

function MonthReport({ month, months, report, formats, onPick, t }) {
  const monthName = formats.long.format(month.start)
  // 20% headroom keeps the spent line and its label clear of the chart title.
  const max = niceCeil(Math.max(month.spent, ...month.timeline.map((point) => point.total)) * 1.2)
  const spentY = (month.spent / max) * CHART_HEIGHT

  let status
  if (month.paidBack) {
    const paidMonth = formats.long.format(month.paidBack)
    if (month.monthsToPayBack === 0) status = t('dashboard.paidBackSame', { month: paidMonth })
    else if (month.monthsToPayBack === 1) status = t('dashboard.paidBackAfterOne', { month: paidMonth })
    else status = t('dashboard.paidBackAfter', { month: paidMonth, count: month.monthsToPayBack })
  } else {
    status = t('dashboard.toPayBack', { amount: formatPrice(month.spent - month.revenue) })
  }

  return (
    <>
      <div className="pm-chips" role="group" aria-label={t('dashboard.purchaseMonthPicker')}>
        {months.map((m) => {
          const on = m.key === month.key
          return (
            <button
              key={m.key}
              type="button"
              className={`pm-chip${on ? ' pm-chip--on' : ''}`}
              aria-pressed={on}
              onClick={() => onPick(m.key)}
            >
              <span className="pm-chip__month">{formats.long.format(m.start)}</span>
              <span className="pm-chip__sub">{t('dashboard.spentAmount', { amount: formatPrice(m.spent) })}</span>
            </button>
          )
        })}
      </div>

      <div className="pm-stats">
        <div className="pm-stat">
          <span className="text-xs text-muted">{t('dashboard.spent')}</span>
          <span className="pm-stat__value">{formatPrice(month.spent)}</span>
        </div>
        <div className="pm-stat">
          <span className="text-xs text-muted">{t('dashboard.revenueSoFar')}</span>
          <span className="pm-stat__value">{formatPrice(month.revenue)}</span>
        </div>
        <div className="pm-stat">
          <span className="text-xs text-muted">{t('dashboard.profitSoFar')}</span>
          <span className={`pm-stat__value ${profitClass(month.profit)}`}>{signed(month.profit)}</span>
        </div>
        <div className="pm-stat">
          <span className="text-xs text-muted">{t('dashboard.unitsSoldLabel')}</span>
          <span className="pm-stat__value">{t('dashboard.unitsOf', { sold: month.sold, bought: month.bought })}</span>
        </div>
      </div>

      <div className="pm-chart">
        <div className="pm-chart__head">
          <h3 className="pm-chart__title">{t('dashboard.runningRevenue')}</h3>
          <span className={`text-sm pm-chart__status ${profitClass(month.profit)}`}>{status}</span>
        </div>
        <div className="pm-chart__body">
          <div className="pm-chart__yaxis" aria-hidden="true">
            <span>{formatPrice(max)}</span>
            <span>{formatPrice(max / 2)}</span>
            <span>{formatPrice(0)}</span>
          </div>
          <div className="pm-chart__plot">
            <div
              className="pm-chart__bars"
              role="img"
              aria-label={t('dashboard.purchaseChartLabel', { month: monthName, spent: formatPrice(month.spent) })}
            >
              {month.timeline.map((point) => (
                <div key={point.start.getTime()} className="pm-chart__slot">
                  <span
                    className={`pm-chart__bar${point.total >= month.spent && month.spent > 0 ? ' pm-chart__bar--paid' : ''}`}
                    style={{ height: `${(point.total / max) * CHART_HEIGHT}px` }}
                  />
                </div>
              ))}
            </div>
            <div className="pm-chart__spent" style={{ bottom: `${spentY}px` }} aria-hidden="true" />
            <span className="pm-chart__spent-label" style={{ bottom: `${spentY + 4}px` }} aria-hidden="true">
              {t('dashboard.spentAmount', { amount: formatPrice(month.spent) })}
            </span>
          </div>
        </div>
        <div className="pm-chart__labels" aria-hidden="true">
          {month.timeline.map((point) => (
            <span key={point.start.getTime()}>{formats.short.format(point.start)}</span>
          ))}
        </div>
        <div className="dash-legend">
          <span>
            <span className="dash-swatch pm-swatch--below" />
            {t('dashboard.belowSpent')}
          </span>
          <span>
            <span className="dash-swatch pm-swatch--paid" />
            {t('dashboard.paidBackLegend')}
          </span>
        </div>
      </div>

      <div className="table-wrap pm-table-wrap">
        <table className="table pm-table">
          <thead>
            <tr>
              <th scope="col">{t('dashboard.productsBoughtIn', { month: monthName })}</th>
              <th scope="col" className="pm-num">{t('dashboard.colBought')}</th>
              <th scope="col" className="pm-num">{t('dashboard.spent')}</th>
              <th scope="col" className="pm-num">{t('dashboard.colSold')}</th>
              <th scope="col" className="pm-num">{t('dashboard.colRevenue')}</th>
              <th scope="col" className="pm-num">{t('dashboard.colProfit')}</th>
            </tr>
          </thead>
          <tbody>
            {month.products.map((product) => {
              const profit = product.revenue - product.spent
              return (
                <tr key={product.productId}>
                  <th scope="row" className="pm-table__name">{product.name ?? t('dashboard.deletedProduct')}</th>
                  <td className="pm-num">{product.bought}</td>
                  <td className="pm-num">{formatPrice(product.spent)}</td>
                  <td className="pm-num">{product.sold}</td>
                  <td className="pm-num">{formatPrice(product.revenue)}</td>
                  <td className={`pm-num pm-strong ${profitClass(profit)}`}>{signed(profit)}</td>
                </tr>
              )
            })}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row" className="pm-table__name pm-strong">{t('dashboard.total')}</th>
              <td className="pm-num pm-strong">{month.bought}</td>
              <td className="pm-num pm-strong">{formatPrice(month.spent)}</td>
              <td className="pm-num pm-strong">{month.sold}</td>
              <td className="pm-num pm-strong">{formatPrice(month.revenue)}</td>
              <td className={`pm-num pm-strong ${profitClass(month.profit)}`}>{signed(month.profit)}</td>
            </tr>
          </tfoot>
        </table>
      </div>

      <p className="text-xs text-muted">
        {t('dashboard.fifoNote')}
        {report.unmatchedUnits > 0 &&
          ` ${t('dashboard.unmatchedNote', { units: report.unmatchedUnits, amount: formatPrice(report.unmatchedRevenue) })}`}
      </p>
    </>
  )
}
