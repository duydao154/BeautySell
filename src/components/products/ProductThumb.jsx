import { useI18n } from '@/i18n/useI18n'
import { getProductImageUrl } from '@/utils/storage'

export default function ProductThumb({ imageUrl, name }) {
  const { t } = useI18n()
  const src = getProductImageUrl(imageUrl)

  return (
    <div className="h-12 w-12 shrink-0 overflow-hidden rounded-[var(--radius-sm)] bg-[var(--color-bg)]">
      {src ? (
        <img src={src} alt={name} loading="lazy" className="h-full w-full object-cover" />
      ) : (
        <div className="flex h-full items-center justify-center text-xs text-muted">
          {t('common.emDash')}
        </div>
      )}
    </div>
  )
}
