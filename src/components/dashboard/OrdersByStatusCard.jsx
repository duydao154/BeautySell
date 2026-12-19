import { useI18n } from '@/i18n/useI18n'

const STATUSES = [
  ['fulfilled', 'var(--color-success)'],
  ['pending', 'var(--color-warning)'],
  ['expired', '#a8a29e'],
  ['cancelled', 'var(--color-sold-out)'],
]

export default function OrdersByStatusCard({ orders }) {
  const { t } = useI18n()
  const { statusCounts, total } = orders
  const shown = STATUSES.filter(([status]) => statusCounts[status] > 0)
  const summary = STATUSES.map(([status]) => `${t(`orderStatus.${status}`)} ${statusCounts[status]}`).join(', ')

  return (
    <section className="card dash-card" aria-labelledby="status-title">
      <div>
        <h2 id="status-title" className="dash-card__title">{t('dashboard.ordersByStatus')}</h2>
        <p className="text-sm text-muted">{t('dashboard.ordersLast30', { count: total })}</p>
      </div>
      {total === 0 ? (
        <p className="text-sm text-muted">{t('dashboard.noOrders')}</p>
      ) : (
        <>
          <div className="dash-status-bar" role="img" aria-label={summary}>
            {shown.map(([status, color]) => (
              <span key={status} style={{ flex: statusCounts[status], background: color }} />
            ))}
          </div>
          <ul className="dash-legend-list">
            {STATUSES.map(([status, color]) => (
              <li key={status}>
                <span className="dash-swatch" style={{ background: color }} />
                <span className="dash-legend-list__name">{t(`orderStatus.${status}`)}</span>
                <span className="dash-num dash-strong">{statusCounts[status]}</span>
                <span className="dash-num text-muted dash-legend-list__pct">
                  {Math.round((statusCounts[status] / total) * 100)}%
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
      <p className="text-sm text-muted">{t('dashboard.pendingExpire')}</p>
    </section>
  )
}
