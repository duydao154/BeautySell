import { Fragment, useState } from 'react'
import ProductThumb from '@/components/products/ProductThumb'
import PurchaseLines from '@/components/purchases/PurchaseLines'
import { useI18n } from '@/i18n/useI18n'
import { formatPrice } from '@/utils/format'
import { getMargin, summarizePurchases } from '@/utils/purchases'

const COLUMN_COUNT = 8

export default function PurchasesTable({ products }) {
  const { t, plural } = useI18n()
  const [openIds, setOpenIds] = useState(() => new Set())

  function toggle(id) {
    setOpenIds((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  return (
    <div className="table-wrap table-wrap--stack">
      <table className="table table--stack">
        <thead>
          <tr>
            <th>{t('common.image')}</th>
            <th>{t('common.product')}</th>
            <th>{t('purchases.bought')}</th>
            <th>{t('purchases.latestCost')}</th>
            <th>{t('purchases.costRange')}</th>
            <th>{t('common.rrpPrice')}</th>
            <th>{t('purchases.salePrice')}</th>
            <th>{t('common.margin')}</th>
          </tr>
        </thead>
        <tbody>
          {products.map((product) => {
            const summary = summarizePurchases(product.purchases)
            const margin = getMargin(product.price, product.cost_price)
            const isOpen = openIds.has(product.id)
            const linesId = `purchase-lines-${product.id}`

            return (
              <Fragment key={product.id}>
                <tr>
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
                    <button
                      type="button"
                      className="purchase-toggle"
                      aria-expanded={isOpen}
                      aria-controls={linesId}
                      onClick={() => toggle(product.id)}
                    >
                      <span className="purchase-toggle__chevron" aria-hidden="true">
                        ▸
                      </span>
                      {plural(summary.count, 'purchases.purchaseCount', 'purchases.purchaseCount_other')}
                    </button>
                  </td>
                  <td className="text-muted whitespace-nowrap" data-label={t('purchases.bought')}>
                    {t('purchases.units', { count: summary.units })}
                  </td>
                  <td className="whitespace-nowrap" data-label={t('purchases.latestCost')}>
                    {product.cost_price == null ? t('common.emDash') : formatPrice(product.cost_price)}
                  </td>
                  <td className="whitespace-nowrap" data-label={t('purchases.costRange')}>
                    {summary.costChanged ? (
                      <span>
                        <span style={{ color: 'var(--color-warning-text)' }} aria-hidden="true">
                          ●{' '}
                        </span>
                        {formatPrice(summary.minCost)} – {formatPrice(summary.maxCost)}
                      </span>
                    ) : (
                      <span className="text-muted">{t('common.emDash')}</span>
                    )}
                  </td>
                  <td className="text-muted whitespace-nowrap" data-label={t('common.rrpPrice')}>
                    {product.rrp_price == null ? t('common.emDash') : formatPrice(product.rrp_price)}
                  </td>
                  <td className="text-muted whitespace-nowrap" data-label={t('purchases.salePrice')}>
                    {formatPrice(product.price)}
                  </td>
                  <td
                    className="whitespace-nowrap"
                    data-label={t('common.margin')}
                    style={margin && margin.amount < 0 ? { color: 'var(--color-sold-out)' } : undefined}
                  >
                    {margin ? (
                      <span>
                        {formatPrice(margin.amount)}
                        {margin.percent != null && (
                          <span className="text-muted ml-1">({margin.percent}%)</span>
                        )}
                      </span>
                    ) : (
                      <span className="text-muted">{t('common.emDash')}</span>
                    )}
                  </td>
                </tr>
                {isOpen && (
                  <tr id={linesId} className="purchase-row">
                    <td colSpan={COLUMN_COUNT}>
                      <div className="purchase-card">
                        <div className="purchase-card__head">
                          <span>
                            <strong>{t('purchases.receiptLines')}</strong>{' '}
                            <span className="text-muted">
                              · {t('purchases.linesSummary', { units: summary.units, lines: summary.count })}
                            </span>
                          </span>
                          <span className="text-muted">{t('purchases.latestNote')}</span>
                        </div>
                        <PurchaseLines purchases={product.purchases} />
                      </div>
                    </td>
                  </tr>
                )}
              </Fragment>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
