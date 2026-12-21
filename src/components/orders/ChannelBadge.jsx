import { useI18n } from '@/i18n/useI18n'

const CHANNELS = {
  whatsapp: { className: 'badge-channel-whatsapp', labelKey: 'cart.whatsapp' },
  facebook: { className: 'badge-channel-facebook', labelKey: 'orders.messenger' },
  offline: { className: 'badge-channel-offline', labelKey: 'orders.outsideSale' },
}

export default function ChannelBadge({ channel }) {
  const { t } = useI18n()
  const { className, labelKey } = CHANNELS[channel] ?? CHANNELS.facebook

  return <span className={`badge ${className}`}>{t(labelKey)}</span>
}
