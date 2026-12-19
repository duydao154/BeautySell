import { useCallback, useEffect, useMemo, useState } from 'react'
import { ShopContext } from '@/context/shopContext'
import { useAuth } from '@/hooks/useAuth'
import { fetchShopById, fetchShopByOwnerId } from '@/utils/shops'

// A superuser owns no shop; the shop they are working on is kept per browser tab.
const ACTIVE_SHOP_KEY = 'beautysell.activeShopId'

function readActiveShopId() {
  try {
    return sessionStorage.getItem(ACTIVE_SHOP_KEY)
  } catch {
    return null
  }
}

function writeActiveShopId(shopId) {
  try {
    if (shopId) sessionStorage.setItem(ACTIVE_SHOP_KEY, shopId)
    else sessionStorage.removeItem(ACTIVE_SHOP_KEY)
  } catch {
    // Storage blocked: the choice lasts until reload.
  }
}

export function ShopProvider({ children }) {
  const { user, isSuperuser } = useAuth()
  const [activeShopId, setActiveShopId] = useState(readActiveShopId)
  const [shop, setShop] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let cancelled = false

    async function fetchShop() {
      const wanted = isSuperuser ? activeShopId : user?.id
      if (!wanted) {
        if (!cancelled) {
          setShop(null)
          setLoading(false)
          setError(null)
        }
        return
      }

      setLoading(true)
      setError(null)

      try {
        const data = isSuperuser ? await fetchShopById(wanted) : await fetchShopByOwnerId(wanted)
        if (!cancelled) {
          setShop(data)
          // The remembered shop was deleted: forget it.
          if (isSuperuser && !data) writeActiveShopId(null)
        }
      } catch (queryError) {
        if (!cancelled) {
          setShop(null)
          setError(queryError.message)
        }
      }

      if (!cancelled) setLoading(false)
    }

    fetchShop()

    return () => {
      cancelled = true
    }
  }, [user?.id, isSuperuser, activeShopId, reloadKey])

  const switchShop = useCallback((shopId) => {
    writeActiveShopId(shopId)
    setActiveShopId(shopId)
  }, [])

  // Re-read the active shop after it was edited elsewhere (name, slug).
  const reloadShop = useCallback(() => setReloadKey((key) => key + 1), [])

  const value = useMemo(
    () => ({
      shop,
      shopId: shop?.id ?? null,
      loading,
      error,
      isSuperuser,
      switchShop,
      reloadShop,
    }),
    [shop, loading, error, isSuperuser, switchShop, reloadShop],
  )

  return <ShopContext.Provider value={value}>{children}</ShopContext.Provider>
}
