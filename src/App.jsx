import { Routes, Route } from 'react-router-dom'
import AdminRouteGuard from '@/components/AdminRouteGuard'
import HomeRedirect from '@/components/HomeRedirect'
import RequireShop from '@/components/RequireShop'
import SuperuserRouteGuard from '@/components/SuperuserRouteGuard'
import AdminLayout from '@/layouts/AdminLayout'
import ShopLayout from '@/layouts/ShopLayout'
import AdminCategories from '@/pages/AdminCategories'
import AdminDashboard from '@/pages/AdminDashboard'
import AdminLogin from '@/pages/AdminLogin'
import AdminOrders from '@/pages/AdminOrders'
import AdminOutsideSale from '@/pages/AdminOutsideSale'
import AdminProductEdit from '@/pages/AdminProductEdit'
import AdminProductNew from '@/pages/AdminProductNew'
import AdminBulkImport from '@/pages/AdminBulkImport'
import AdminProducts from '@/pages/AdminProducts'
import AdminPurchases from '@/pages/AdminPurchases'
import AdminShopEdit from '@/pages/AdminShopEdit'
import AdminShopNew from '@/pages/AdminShopNew'
import AdminShops from '@/pages/AdminShops'
import Cart, { CartRedirect } from '@/pages/Cart'
import ProductDetail from '@/pages/ProductDetail'
import ShopStorefront from '@/pages/ShopStorefront'

function App() {
  return (
    <Routes>
      <Route path="/" element={<HomeRedirect />} />

      <Route element={<ShopLayout />}>
        <Route path="/shop/:slug" element={<ShopStorefront />} />
        <Route path="/shop/:slug/product/:productId" element={<ProductDetail />} />
        <Route path="/cart/:slug" element={<Cart />} />
        <Route path="/cart" element={<CartRedirect />} />
      </Route>

      <Route path="/admin/login" element={<AdminLogin />} />
      <Route
        path="/admin"
        element={
          <AdminRouteGuard>
            <AdminLayout />
          </AdminRouteGuard>
        }
      >
        <Route element={<SuperuserRouteGuard />}>
          <Route path="shops" element={<AdminShops />} />
          <Route path="shops/new" element={<AdminShopNew />} />
          <Route path="shops/:id/edit" element={<AdminShopEdit />} />
        </Route>

        <Route element={<RequireShop />}>
          <Route index element={<AdminDashboard />} />
          <Route path="products" element={<AdminProducts />} />
          <Route path="products/new" element={<AdminProductNew />} />
          <Route path="products/import" element={<AdminBulkImport />} />
          <Route path="products/:id/edit" element={<AdminProductEdit />} />
          <Route path="purchases" element={<AdminPurchases />} />
          <Route path="orders/new" element={<AdminOutsideSale />} />
          <Route path="orders" element={<AdminOrders />} />
          <Route path="categories" element={<AdminCategories />} />
        </Route>
      </Route>
    </Routes>
  )
}

export default App
