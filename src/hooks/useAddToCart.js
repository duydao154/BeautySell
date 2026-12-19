import { useCallback } from 'react'
import { useI18n } from '@/i18n/useI18n'
import { useCartStore } from '@/store/cartStore'
import { useToastStore } from '@/store/toastStore'

/** Adds a product to the cart and confirms it with a toast linking to the cart. */
export function useAddToCart() {
  const { t } = useI18n()
  const addItem = useCartStore((state) => state.addItem)
  const showToast = useToastStore((state) => state.showToast)

  return useCallback(
    (item) => {
      const added = addItem(item)

      if (added) {
        showToast({
          message: t('cart.added', { name: item.name }),
          action: { label: t('cart.viewCart'), to: `/cart/${item.shopSlug}` },
        })
      }

      return added
    },
    [addItem, showToast, t],
  )
}
