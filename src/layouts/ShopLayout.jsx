import { Link, Outlet } from 'react-router-dom'
import CartLink from '@/components/ui/CartLink'
import CurrencySelect from '@/components/ui/CurrencySelect'
import LanguageSelect from '@/components/ui/LanguageSelect'
import Toast from '@/components/ui/Toast'
import { useI18n } from '@/i18n/useI18n'

export default function ShopLayout() {
  const { t } = useI18n()

  return (
    <div className="flex min-h-[60vh] flex-col">
      <header className="page-header flex items-center gap-3 px-4 py-3 sm:gap-4 sm:px-6 sm:py-4">
        <Link to="/" className="brand-label min-w-0">
          {t('app.title')}
        </Link>
        <div className="ml-auto flex shrink-0 items-center gap-2 sm:gap-3">
          <LanguageSelect />
          <CurrencySelect />
          <CartLink />
        </div>
      </header>
      <Outlet />
      <Toast />
    </div>
  )
}
