import { Navigate, Outlet } from 'react-router-dom'
import { useShop } from '@/hooks/useShop'
import { useI18n } from '@/i18n/useI18n'

// Shop-scoped admin pages: wait for the active shop. A superuser without one picks it in the shop list.
export default function RequireShop() {
  const { shop, loading, error, isSuperuser } = useShop()
  const { t, mapError } = useI18n()

  if (loading) return <p className="text-sm text-muted">{t('admin.loadingShop')}</p>

  if (error) {
    return (
      <div role="alert" className="alert-error">
        {t('errors.failedLoadShop')} {mapError(error)}
      </div>
    )
  }

  if (!shop) {
    if (isSuperuser) return <Navigate to="/admin/shops" replace />
    return <div className="alert-info">{t('admin.noShop')}</div>
  }

  // Remount the page when a superuser switches shop, so no state from the old shop survives.
  return <Outlet key={shop.id} />
}
