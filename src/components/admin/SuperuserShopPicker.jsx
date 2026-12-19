import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useShop } from '@/hooks/useShop'
import { useI18n } from '@/i18n/useI18n'
import { fetchAllShopsWithOwners } from '@/utils/shops'

// Header dropdown: which shop a superuser is working on. Changing it reopens the same admin page for that shop.
export default function SuperuserShopPicker() {
  const { shopId, switchShop } = useShop()
  const { t } = useI18n()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [shops, setShops] = useState([])

  // Refetch on navigation so new / renamed / deleted shops show up.
  useEffect(() => {
    let cancelled = false
    fetchAllShopsWithOwners()
      .then((data) => {
        if (!cancelled) setShops(data)
      })
      .catch(() => {
        if (!cancelled) setShops([])
      })
    return () => {
      cancelled = true
    }
  }, [pathname])

  function handleChange(event) {
    const nextId = event.target.value || null
    switchShop(nextId)
    // Detail pages (edit product) belong to the old shop; go to the shop's list page instead.
    if (!nextId) navigate('/admin/shops')
    else if (/^\/admin\/products\/.+/.test(pathname)) navigate('/admin/products')
    else if (pathname.startsWith('/admin/shops')) navigate('/admin')
  }

  return (
    <label className="mt-0.5 block">
      <span className="sr-only">{t('superuser.activeShop')}</span>
      <select
        className="select shop-picker"
        value={shopId ?? ''}
        onChange={handleChange}
      >
        <option value="">{t('superuser.noActiveShop')}</option>
        {shops.map((shop) => (
          <option key={shop.id} value={shop.id}>
            {shop.name}
          </option>
        ))}
      </select>
    </label>
  )
}
