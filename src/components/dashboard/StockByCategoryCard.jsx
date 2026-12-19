import { useI18n } from '@/i18n/useI18n'
import { formatPrice } from '@/utils/format'

export default function StockByCategoryCard({ stock }) {
  const { t } = useI18n()
  const max = Math.max(0, ...stock.byCategory.map((c) => c.value))
  const margin = stock.value - stock.cost
  const marginPct = stock.value > 0 ? Math.round((margin / stock.value) * 100) : 0

  return (
    <section className="card dash-card" aria-labelledby="cat-title">
      <div>
        <h2 id="cat-title" className="dash-card__title">{t('dashboard.stockByCategory')}</h2>
        <p className="text-sm text-muted">{t('dashboard.stockByCategoryNote')}</p>
      </div>
      {stock.byCategory.length === 0 ? (
        <p className="text-sm text-muted">{t('dashboard.noStock')}</p>
      ) : (
        <>
          <div className="dash-legend">
            <span><span className="dash-swatch dash-swatch--cost" />{t('dashboard.cost')}</span>
            <span><span className="dash-swatch dash-swatch--margin" />{t('dashboard.marginLabel')}</span>
          </div>
          <div className="dash-rows">
            {stock.byCategory.map((category) => {
              const name = category.name ?? t('admin.noCategory')
              const costShare = max > 0 ? (category.cost / max) * 100 : 0
              const marginShare = max > 0 ? ((category.value - category.cost) / max) * 100 : 0
              return (
                <div
                  key={name}
                  className="dash-cat-row"
                  role="img"
                  aria-label={t('dashboard.categoryAria', {
                    name,
                    value: formatPrice(category.value),
                    cost: formatPrice(category.cost),
                    margin: formatPrice(category.value - category.cost),
                  })}
                >
                  <span className="dash-cat-row__name">{name}</span>
                  <span className="dash-cat-row__bar">
                    <span className="dash-bar--cost" style={{ width: `${costShare}%` }} />
                    <span className="dash-bar--margin" style={{ width: `${marginShare}%` }} />
                  </span>
                  <span className="dash-num dash-cat-row__value">{formatPrice(category.value)}</span>
                </div>
              )
            })}
          </div>
          <p className="text-sm text-muted dash-num">
            {t('dashboard.marginTotal', { amount: formatPrice(margin), pct: marginPct })}
          </p>
        </>
      )}
    </section>
  )
}
