import { Link } from 'react-router-dom'
import { useI18n } from '@/i18n/useI18n'
import { formatPrice } from '@/utils/format'

export default function LowStockCard({ stock }) {
  const { t } = useI18n()

  return (
    <section className="card dash-card" aria-labelledby="low-title">
      <div className="dash-card__head">
        <div>
          <h2 id="low-title" className="dash-card__title">{t('dashboard.runningLow')}</h2>
          <p className="text-sm text-muted">{t('dashboard.runningLowNote', { count: stock.lowCount })}</p>
        </div>
        <Link to="/admin/products" className="link text-sm">{t('dashboard.viewAll')}</Link>
      </div>
      {stock.lowCount === 0 ? (
        <p className="text-sm text-muted">{t('dashboard.nothingLow')}</p>
      ) : (
        <ul className="dash-low">
          {stock.lowStock.map((product) => (
            <li key={product.id}>
              <Link to={`/admin/products/${product.id}/edit`} className="dash-low__name">{product.name}</Link>
              <span className="dash-num text-muted">{formatPrice(product.price)}</span>
              <span className="badge dash-low__badge">{t('dashboard.oneLeft')}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
