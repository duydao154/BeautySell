import DashboardStats from '@/components/dashboard/DashboardStats'
import LowStockCard from '@/components/dashboard/LowStockCard'
import OrdersByStatusCard from '@/components/dashboard/OrdersByStatusCard'
import PurchaseMonthCard from '@/components/dashboard/PurchaseMonthCard'
import RevenueCard from '@/components/dashboard/RevenueCard'
import StockByCategoryCard from '@/components/dashboard/StockByCategoryCard'
import TopProductsCard from '@/components/dashboard/TopProductsCard'
import { useDashboardData } from '@/hooks/useDashboardData'
import { useShop } from '@/hooks/useShop'
import { useI18n } from '@/i18n/useI18n'

export default function AdminDashboard() {
  const { shop, shopId } = useShop()
  const { t } = useI18n()
  const { loading, error, stock, orders } = useDashboardData(shopId)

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

      {/* Keyed by shop so a superuser switching shops starts from a fresh report. */}
      <PurchaseMonthCard key={shopId} />

      {!loading && !error && (
        <>
          <div className="dash-row">
            <div className="dash-row__wide">
              <StockByCategoryCard stock={stock} />
            </div>
            <div className="dash-row__narrow">
              <TopProductsCard orders={orders} />
            </div>
          </div>
          <LowStockCard stock={stock} />
        </>
      )}
    </div>
  )
}
