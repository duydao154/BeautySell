import { useI18n } from '@/i18n/useI18n'
import { formatPrice } from '@/utils/format'

function Stat({ label, value, note, tone }) {
  return (
    <div className="card dash-stat">
      <span className="text-sm text-muted">{label}</span>
      <span className="dash-stat__value">{value}</span>
      <span className={`text-sm ${tone ?? 'text-muted'}`}>{note}</span>
    </div>
  )
}

export default function DashboardStats({ stock, orders }) {
  const { t } = useI18n()

  return (
    <section className="dash-stats" aria-label={t('dashboard.keyFigures')}>
      <Stat
        label={t('dashboard.revenue30')}
        value={formatPrice(orders.revenue)}
        note={t('dashboard.fulfilledCount', { count: orders.statusCounts.fulfilled })}
      />
      <Stat
        label={t('dashboard.pendingOrders')}
        value={orders.statusCounts.pending}
        note={t('dashboard.reservedUnits', { count: stock.reserved })}
      />
      <Stat
        label={t('dashboard.stockValue')}
        value={formatPrice(stock.value)}
        note={t('dashboard.stockNote', { units: stock.units, cost: formatPrice(stock.cost) })}
      />
      <Stat
        label={t('dashboard.lowStock')}
        value={stock.lowCount}
        note={t('dashboard.lowStockNote')}
        tone={stock.lowCount > 0 ? 'dash-stat__warn' : undefined}
      />
    </section>
  )
}
