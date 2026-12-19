import { useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import AdminAssistant from '@/components/admin/AdminAssistant'
import LanguageSelect from '@/components/ui/LanguageSelect'
import { ShopProvider } from '@/context/ShopProvider'
import { useAuth } from '@/hooks/useAuth'
import { useShop } from '@/hooks/useShop'
import { useI18n } from '@/i18n/useI18n'
import { signOut } from '@/utils/auth'

const navLinkClass = ({ isActive }) => `nav-link${isActive ? ' nav-link--active' : ''}`

export default function AdminLayout() {
  return (
    <ShopProvider>
      <AdminLayoutShell />
    </ShopProvider>
  )
}

function AdminLayoutShell() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const { shop, loading, error } = useShop()
  const { t, mapError } = useI18n()
  const [signingOut, setSigningOut] = useState(false)
  const navRef = useRef(null)
  const { pathname } = useLocation()

  // On phones the nav row scrolls sideways; keep the current page's link in view.
  useEffect(() => {
    navRef.current
      ?.querySelector('.nav-link--active')
      ?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [pathname, shop])

  async function handleSignOut() {
    setSigningOut(true)
    await signOut()
    navigate('/admin/login', { replace: true })
  }

  return (
    <div className="min-h-[60vh]">
      <header className="page-header px-4 py-3 sm:px-6 sm:py-4">
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="brand-label">{t('app.admin')}</p>
            {shop ? (
              <p className="mt-0.5 truncate text-sm font-medium">{shop.name}</p>
            ) : (
              user?.email && <p className="mt-0.5 text-sm text-muted">{user.email}</p>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <LanguageSelect />
            <button
              type="button"
              onClick={handleSignOut}
              disabled={signingOut}
              className="btn btn-outline whitespace-nowrap"
            >
              {signingOut ? t('common.signingOut') : t('nav.signOut')}
            </button>
          </div>
        </div>

        {shop && (
          <nav ref={navRef} className="admin-nav">
            <NavLink to="/admin" end className={navLinkClass}>
              {t('nav.dashboard')}
            </NavLink>
            <NavLink to="/admin/products" className={navLinkClass}>
              {t('nav.products')}
            </NavLink>
            <NavLink to="/admin/purchases" className={navLinkClass}>
              {t('nav.purchases')}
            </NavLink>
            <NavLink to="/admin/orders" className={navLinkClass}>
              {t('nav.orders')}
            </NavLink>
            <NavLink to="/admin/categories" className={navLinkClass}>
              {t('nav.categories')}
            </NavLink>
          </nav>
        )}
      </header>

      <main className="admin-main">
        {loading ? (
          <p className="text-sm text-muted">{t('admin.loadingShop')}</p>
        ) : error ? (
          <div role="alert" className="alert-error">
            {t('errors.failedLoadShop')} {mapError(error)}
          </div>
        ) : !shop ? (
          <div className="alert-info">{t('admin.noShop')}</div>
        ) : (
          <Outlet />
        )}
      </main>

      {shop && <AdminAssistant />}
    </div>
  )
}
