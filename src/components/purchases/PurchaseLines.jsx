import { useI18n } from '@/i18n/useI18n'
import { formatPrice } from '@/utils/format'
import { formatPurchaseDate } from '@/utils/purchases'

export default function PurchaseLines({ purchases }) {
  const { t } = useI18n()

  return (
    <table className="purchase-lines">
      <thead>
        <tr>
          <th>{t('purchases.date')}</th>
          <th>{t('purchases.invoice')}</th>
          <th>{t('purchases.order')}</th>
          <th className="num">{t('purchases.qty')}</th>
          <th className="num">{t('purchases.unitCost')}</th>
          <th className="num">{t('common.rrpPrice')}</th>
          <th className="num">{t('purchases.discount')}</th>
          <th className="num">{t('purchases.lineTotal')}</th>
        </tr>
      </thead>
      <tbody>
        {purchases.map((purchase, index) => (
          <tr key={purchase.id} className={index === 0 ? 'purchase-lines__latest' : undefined}>
            <td className="whitespace-nowrap">
              {formatPurchaseDate(purchase.purchased_on)}
              {index === 0 && <span className="purchase-tag">{t('purchases.latest')}</span>}
            </td>
            <td className="font-mono text-xs">{purchase.invoice_number}</td>
            <td className="font-mono text-xs">{purchase.order_number ?? t('common.emDash')}</td>
            <td className="num">{purchase.quantity}</td>
            <td className="num">{formatPrice(purchase.unit_cost)}</td>
            <td className="num">
              {purchase.unit_rrp == null ? t('common.emDash') : formatPrice(purchase.unit_rrp)}
            </td>
            <td className="num">
              {purchase.discount_pct == null ? t('common.emDash') : `${purchase.discount_pct}%`}
            </td>
            <td className="num">{formatPrice(purchase.unit_cost * purchase.quantity)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
