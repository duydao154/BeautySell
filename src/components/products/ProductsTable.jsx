import { Link } from 'react-router-dom'
import ProductStatusBadge from '@/components/products/ProductStatusBadge'
import { useI18n } from '@/i18n/useI18n'
import { formatPrice } from '@/utils/format'
import { getProductImageUrl } from '@/utils/storage'

function getMargin(product) {
  if (product.cost_price == null) return null

  const amount = product.price - product.cost_price
  const percent = product.price > 0 ? Math.round((amount / product.price) * 100) : null

  return { amount, percent }
}

export default function ProductsTable({ products, deletingId, onDelete }) {
  const { t } = useI18n()

  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            <th>{t('common.image')}</th>
            <th>{t('common.name')}</th>
            <th>{t('common.category')}</th>
            <th>{t('common.price')}</th>
            <th>{t('common.costPrice')}</th>
            <th>{t('common.rrpPrice')}</th>
            <th>{t('common.margin')}</th>
            <th>{t('common.quantity')}</th>
            <th>{t('common.status')}</th>
            <th style={{ textAlign: 'right' }}>{t('common.actions')}</th>
          </tr>
        </thead>
        <tbody>
          {products.map((product) => {
            const imageUrl = getProductImageUrl(product.image_url)
            const margin = getMargin(product)

            return (
              <tr key={product.id}>
                <td>
                  <div className="h-12 w-12 shrink-0 overflow-hidden rounded-[var(--radius-sm)] bg-[var(--color-bg)]">
                    {imageUrl ? (
                      <img
                        src={imageUrl}
                        alt={product.name}
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-xs text-muted">
                        {t('common.emDash')}
                      </div>
                    )}
                  </div>
                </td>
                <td>
                  <div className="font-medium">{product.name}</div>
                  {product.ean && (
                    <div className="text-xs text-muted">
                      {t('common.ean')} {product.ean}
                    </div>
                  )}
                </td>
                <td className="text-muted">{product.category?.name ?? t('common.emDash')}</td>
                <td className="text-muted whitespace-nowrap">{formatPrice(product.price)}</td>
                <td className="text-muted whitespace-nowrap">
                  {product.cost_price == null ? t('common.emDash') : formatPrice(product.cost_price)}
                </td>
                <td className="text-muted whitespace-nowrap">
                  {product.rrp_price == null ? t('common.emDash') : formatPrice(product.rrp_price)}
                </td>
                <td
                  className="whitespace-nowrap"
                  style={margin && margin.amount < 0 ? { color: 'var(--color-sold-out)' } : undefined}
                >
                  {margin ? (
                    <>
                      {formatPrice(margin.amount)}
                      {margin.percent != null && (
                        <span className="text-muted ml-1">({margin.percent}%)</span>
                      )}
                    </>
                  ) : (
                    <span className="text-muted">{t('common.emDash')}</span>
                  )}
                </td>
                <td className="text-muted">
                  {product.quantity} {t('common.totalLabel')}
                  {product.reserved_quantity > 0 && (
                    <span style={{ color: 'var(--color-warning)', marginLeft: '6px' }}>
                      ({product.reserved_quantity} {t('common.reserved')},{' '}
                      {product.quantity - product.reserved_quantity} {t('common.free')})
                    </span>
                  )}
                </td>
                <td>
                  <ProductStatusBadge status={product.status} />
                </td>
                <td className="whitespace-nowrap" style={{ textAlign: 'right' }}>
                  <Link to={`/admin/products/${product.id}/edit`} className="link text-sm">
                    {t('common.edit')}
                  </Link>
                  <button
                    type="button"
                    onClick={() => onDelete(product)}
                    disabled={deletingId === product.id}
                    className="text-danger-btn ml-4"
                  >
                    {deletingId === product.id ? t('common.deleting') : t('common.delete')}
                  </button>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
