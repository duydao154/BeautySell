import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '@/hooks/useAuth'
import { useI18n } from '@/i18n/useI18n'

// Superuser-only pages. Signed out → login; signed-in shop admin → their dashboard.
export default function SuperuserRouteGuard({ children }) {
  const { isAuthenticated, isSuperuser, loading } = useAuth()
  const { t } = useI18n()

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center px-4 py-12">
        <p className="text-sm text-muted">{t('admin.checkingSession')}</p>
      </div>
    )
  }

  if (!isAuthenticated) return <Navigate to="/admin/login" replace />
  if (!isSuperuser) return <Navigate to="/admin" replace />

  return children ?? <Outlet />
}
