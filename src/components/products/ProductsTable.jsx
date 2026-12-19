import { Link } from 'react-router-dom'
import ProductStatusBadge from '@/components/products/ProductStatusBadge'
import ProductThumb from '@/components/products/ProductThumb'
import { useI18n } from '@/i18n/useI18n'
import { formatPrice } from '@/utils/format'

export default function ProductsTable({ products, deletingId, onDelete }) {
  const { t } = useI18n()

  return (
    <div className="table-wrap table-wrap--stack">
      <table className="table table--stack">
        <thead>
          <tr>
            <th>{t('common.image')}</th>
            <th>{t('common.name')}</th>
            <th>{t('common.category')}</th>
            <th>{t('common.price')}</th>
            <th>{t('common.quantity')}</th>
            <th>{t('common.status')}</th>
            <th style={{ textAlign: 'right' }}>{t('common.actions')}</th>
          </tr>
        </thead>
        <tbody>
          {products.map((product) => (
            <tr key={product.id}>
              <td className="stack-thumb">
                <ProductThumb imageUrl={product.image_url} name={product.name} />
              </td>
              <td className="stack-title">
                <div className="font-medium">{product.name}</div>
                {product.ean && (
                  <div className="text-xs text-muted">
                    {t('common.ean')} {product.ean}
                  </div>
                )}
              </td>
              <td className="text-muted" data-label={t('common.category')}>
                {product.category?.name ?? t('common.emDash')}
              </td>
              <td className="text-muted whitespace-nowrap" data-label={t('common.price')}>
                {formatPrice(product.price)}
              </td>
              <td className="text-muted" data-label={t('common.quantity')}>
                <span>
                  {product.quantity} {t('common.totalLabel')}
                  {product.reserved_quantity > 0 && (
                    <span style={{ color: 'var(--color-warning-text)', marginLeft: '6px' }}>
                      ({product.reserved_quantity} {t('common.reserved')},{' '}
                      {product.quantity - product.reserved_quantity} {t('common.free')})
                    </span>
                  )}
                </span>
              </td>
              <td data-label={t('common.status')}>
                <ProductStatusBadge status={product.status} />
              </td>
              <td className="stack-actions whitespace-nowrap" style={{ textAlign: 'right' }}>
                <Link to={`/admin/products/${product.id}/edit`} className="link row-action text-sm">
                  {t('common.edit')}
                </Link>
                <button
                  type="button"
                  onClick={() => onDelete(product)}
                  disabled={deletingId === product.id}
                  className="text-danger-btn row-action ml-4"
                >
                  {deletingId === product.id ? t('common.deleting') : t('common.delete')}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
