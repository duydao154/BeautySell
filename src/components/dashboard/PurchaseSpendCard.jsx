import { useState } from 'react'
import { INTL_LOCALES } from '@/i18n/messages'
import { getLocale } from '@/i18n/runtime'
import { useI18n } from '@/i18n/useI18n'
import { formatPrice } from '@/utils/format'

const CHART_HEIGHT = 170

function belowRrp(paid, rrp) {
  return rrp > 0 ? Math.round((1 - paid / rrp) * 100) : null
}

export default function PurchaseSpendCard({ months }) {
  const { t } = useI18n()
  const [active, setActive] = useState(null)
  const locale = INTL_LOCALES[getLocale()]
  const short = new Intl.DateTimeFormat(locale, { month: 'short' })
  const long = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' })
  const max = Math.max(0, ...months.map((m) => Math.max(m.paid, m.rrp)))
  const paid = months.reduce((sum, m) => sum + m.paid, 0)
  const rrp = months.reduce((sum, m) => sum + m.rrp, 0)

  let readout = t('dashboard.spendTotal', { paid: formatPrice(paid), rrp: formatPrice(rrp), pct: belowRrp(paid, rrp) ?? 0 })
  if (active != null) {
    const month = months[active]
    readout =
      month.paid === 0
        ? t('dashboard.spendNone', { month: long.format(month.start) })
        : t('dashboard.spendMonth', {
            month: long.format(month.start),
            paid: formatPrice(month.paid),
            rrp: formatPrice(month.rrp),
            pct: belowRrp(month.paid, month.rrp) ?? 0,
          })
  }

  return (
    <section className="card dash-card" aria-labelledby="buy-title">
      <div>
        <h2 id="buy-title" className="dash-card__title">{t('dashboard.purchaseSpend')}</h2>
        <p className="text-sm text-muted">{t('dashboard.purchaseSpendNote')}</p>
      </div>
      {months.length === 0 ? (
        <p className="text-sm text-muted">{t('dashboard.noPurchases')}</p>
      ) : (
        <>
          <div className="dash-legend">
            <span><span className="dash-swatch dash-swatch--cost" />{t('dashboard.paid')}</span>
            <span><span className="dash-swatch dash-swatch--margin" />{t('dashboard.listValue')}</span>
          </div>
          <p className="text-sm dash-num" aria-live="polite">{readout}</p>
          <div className="dash-columns" onMouseLeave={() => setActive(null)}>
            {months.map((month, index) => (
              <div
                key={month.key}
                className={`dash-columns__col${active === index ? ' dash-columns__col--active' : ''}`}
                tabIndex={0}
                aria-label={t('dashboard.spendMonth', {
                  month: long.format(month.start),
                  paid: formatPrice(month.paid),
                  rrp: formatPrice(month.rrp),
                  pct: belowRrp(month.paid, month.rrp) ?? 0,
                })}
                onMouseEnter={() => setActive(index)}
                onFocus={() => setActive(index)}
                onBlur={() => setActive(null)}
              >
                <span className="dash-bar--cost" style={{ height: max > 0 ? `${(month.paid / max) * CHART_HEIGHT}px` : 0 }} />
                <span className="dash-bar--margin" style={{ height: max > 0 ? `${(month.rrp / max) * CHART_HEIGHT}px` : 0 }} />
              </div>
            ))}
          </div>
          <div className="dash-columns__labels" aria-hidden="true">
            {months.map((month) => (
              <span key={month.key}>{short.format(month.start)}</span>
            ))}
          </div>
        </>
      )}
    </section>
  )
}
