import { useI18n } from '@/i18n/useI18n'

export default function TopProductsCard({ orders }) {
  const { t } = useI18n()
  const top = orders.topProducts
  const max = Math.max(1, ...top.map((p) => p.units))

  return (
    <section className="card dash-card" aria-labelledby="top-title">
      <div>
        <h2 id="top-title" className="dash-card__title">{t('dashboard.topProducts')}</h2>
        <p className="text-sm text-muted">{t('dashboard.topProductsNote')}</p>
      </div>
      {top.length === 0 ? (
        <p className="text-sm text-muted">{t('dashboard.noTopProducts')}</p>
      ) : (
        <ol className="dash-top">
          {top.map((product) => (
            <li key={product.id ?? 'deleted'}>
              <div className="dash-top__row">
                <span className="dash-top__name">{product.name ?? t('dashboard.deletedProduct')}</span>
                <span className="dash-num text-muted">{t('dashboard.unitsSold', { count: product.units })}</span>
              </div>
              <span className="dash-top__track">
                <span className="dash-top__fill" style={{ width: `${(product.units / max) * 100}%` }} />
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
