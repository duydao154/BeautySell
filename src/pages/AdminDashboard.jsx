import { Link } from 'react-router-dom'
import DashboardStats from '@/components/dashboard/DashboardStats'
import LowStockCard from '@/components/dashboard/LowStockCard'
import OrdersByStatusCard from '@/components/dashboard/OrdersByStatusCard'
import PurchaseSpendCard from '@/components/dashboard/PurchaseSpendCard'
import RevenueCard from '@/components/dashboard/RevenueCard'
import StockByCategoryCard from '@/components/dashboard/StockByCategoryCard'
import TopProductsCard from '@/components/dashboard/TopProductsCard'
import { useDashboardData } from '@/hooks/useDashboardData'
import { useShop } from '@/hooks/useShop'
import { useI18n } from '@/i18n/useI18n'

export default function AdminDashboard() {
  const { shop, shopId } = useShop()
  const { t } = useI18n()
  const { loading, error, stock, orders, months } = useDashboardData(shopId)

  return (
    <div className="dash">
      <div>
        <h1 className="page-title">{t('admin.dashboardTitle')}</h1>
        <p className="page-subtitle">{t('admin.managing', { name: shop.name, slug: shop.slug })}</p>
      </div>

      {error && (
        <div role="alert" className="alert-error">
          {error}
        </div>
      )}
      {loading && <p className="text-sm text-muted">{t('dashboard.loadingAll')}</p>}
      {!loading && !error && <DashboardStats stock={stock} orders={orders} />}

      <div className="dash-row">
        <div className="dash-row__wide">
          <RevenueCard />
        </div>
        {!loading && !error && (
          <div className="dash-row__narrow">
            <OrdersByStatusCard orders={orders} />
          </div>
        )}
      </div>

      {!loading && !error && (
        <>
          <div className="dash-row">
            <StockByCategoryCard stock={stock} />
            <PurchaseSpendCard months={months} />
          </div>
          <div className="dash-row">
            <TopProductsCard orders={orders} />
            <LowStockCard stock={stock} />
          </div>
        </>
      )}

      <nav className="dash-shortcuts" aria-label={t('dashboard.shortcuts')}>
        <Link to="/admin/products" className="card card-link px-4 py-3 text-sm font-medium">
          {t('admin.manageProducts')}
        </Link>
        <Link to="/admin/products/import" className="card card-link px-4 py-3 text-sm font-medium">
          {t('admin.bulkImport')}
        </Link>
        <Link to="/admin/orders" className="card card-link px-4 py-3 text-sm font-medium">
          {t('nav.orders')}
        </Link>
        <Link to="/admin/categories" className="card card-link px-4 py-3 text-sm font-medium">
          {t('admin.manageCategories')}
        </Link>
      </nav>
    </div>
  )
}
