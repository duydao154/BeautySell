import { useI18n } from '@/i18n/useI18n'

const BADGES = {
  available: { className: 'badge-success', label: 'product.available' },
  sold_out: { className: 'badge-sold-out', label: 'product.soldOutStatus' },
  hidden: { className: 'badge-hidden', label: 'product.hiddenStatus' },
}

export default function ProductStatusBadge({ status }) {
  const { t } = useI18n()
  const badge = BADGES[status] ?? BADGES.sold_out

  return <span className={`badge ${badge.className}`}>{t(badge.label)}</span>
}
