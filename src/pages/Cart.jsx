import { useMemo, useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import BackButton from '@/components/ui/BackButton'
import CheckoutContactForm from '@/components/cart/CheckoutContactForm'
import { useFormatPrice } from '@/hooks/useFormatPrice'
import { useI18n } from '@/i18n/useI18n'
import { selectCartTotal, useCartStore } from '@/store/cartStore'
import { prepareOrderCheckout } from '@/utils/checkout'
import { getCheckoutContactValue } from '@/utils/contactValidation'
import { getProductImageUrl } from '@/utils/storage'

/** @typedef {'idle' | 'checkout'} CheckoutStep */

export function CartRedirect() {
  const cartShopSlug = useCartStore((state) => state.items[0]?.shopSlug)

  if (cartShopSlug) {
    return <Navigate to={`/cart/${cartShopSlug}`} replace />
  }

  // No shop to go back to: the shop directory is not public.
  return <EmptyCartNoShop />
}

function EmptyCartNoShop() {
  const { t } = useI18n()
  return (
    <div className="px-6 py-10">
      <p className="text-sm text-muted">{t('cart.empty')}</p>
    </div>
  )
}

export default function Cart() {
  const { slug } = useParams()
  const { t, mapError } = useI18n()
  const items = useCartStore((state) => state.items)
  const updateQuantity = useCartStore((state) => state.updateQuantity)
  const removeItem = useCartStore((state) => state.removeItem)
  const clearCart = useCartStore((state) => state.clearCart)
  const total = useCartStore(selectCartTotal)
  const formatPrice = useFormatPrice()

  /** @type {[CheckoutStep, Function]} */
  const [checkoutStep, setCheckoutStep] = useState('idle')
  const [activeTab, setActiveTab] = useState('whatsapp')
  const [phoneCountryCode, setPhoneCountryCode] = useState('84')
  const [customerName, setCustomerName] = useState('')
  const [contactValue, setContactValue] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [checkoutError, setCheckoutError] = useState('')
  const [orderSuccess, setOrderSuccess] = useState('')

  const cartShopSlug = items[0]?.shopSlug

  const checkoutChannelLabel = useMemo(
    () => (activeTab === 'whatsapp' ? t('cart.whatsapp') : t('cart.facebook')),
    [activeTab, t],
  )

  if (cartShopSlug && cartShopSlug !== slug) {
    return <Navigate to={`/cart/${cartShopSlug}`} replace />
  }

  if (items.length === 0) {
    return (
      <div className="px-6 py-10">
        <h1 className="page-title">{t('cart.title')}</h1>
        {orderSuccess ? (
          <div className="alert-info mt-8">{orderSuccess}</div>
        ) : (
          <div className="alert-info mt-8">{t('cart.empty')}</div>
        )}
        <BackButton to={`/shop/${slug}`} className="mt-6">
          {t('cart.backToShop')}
        </BackButton>
      </div>
    )
  }

  const shopId = items[0].shopId
  const shopSlug = items[0].shopSlug

  function handleStartCheckout() {
    setCheckoutError('')
    setPhoneCountryCode('84')
    setCustomerName('')
    setContactValue('')
    setCheckoutStep('checkout')
    setActiveTab('whatsapp')
  }

  function handleTabChange(tab) {
    setActiveTab(tab)
    setContactValue('')
    setCheckoutError('')
  }

  async function handleSendOrder() {
    setCheckoutError('')
    setSubmitting(true)

    try {
      const prepared = await prepareOrderCheckout({
        shopId,
        channel: activeTab,
        customerName,
        contactValue: getCheckoutContactValue(activeTab, contactValue, phoneCountryCode),
        items,
      })

      setOrderSuccess(
        t('cart.orderSuccess', {
          reference: prepared.orderReference,
          channel: checkoutChannelLabel,
        }),
      )
      clearCart()
      setCheckoutStep('idle')
      setCustomerName('')
      setContactValue('')
      setSubmitting(false)
    } catch (error) {
      setCheckoutError(mapError(error) || t('errors.failedSendOrder'))
      setSubmitting(false)
    }
  }

  function handleCancelCheckout() {
    setCheckoutStep('idle')
    setCustomerName('')
    setContactValue('')
    setCheckoutError('')
    setSubmitting(false)
  }

  return (
    <div className="px-6 py-10">
      <div className="mb-6 flex items-center justify-between gap-4">
        <h1 className="page-title">{t('cart.title')}</h1>
        <button type="button" onClick={clearCart} className="btn btn-outline">
          {t('cart.clearCart')}
        </button>
      </div>

      <ul className="space-y-4">
        {items.map((item) => {
          const imageUrl = getProductImageUrl(item.image_url)

          return (
            <li key={item.productId} className="card flex gap-4 p-4">
              <Link
                to={`/shop/${item.shopSlug}/product/${item.productId}`}
                className="h-20 w-20 shrink-0 overflow-hidden rounded-[var(--radius-sm)] border border-[var(--color-border)]"
              >
                {imageUrl ? (
                  <img src={imageUrl} alt={item.name} className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full items-center justify-center text-xs text-muted">
                    {t('common.noImage')}
                  </div>
                )}
              </Link>

              <div className="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <Link
                    to={`/shop/${item.shopSlug}/product/${item.productId}`}
                    className="link font-medium"
                  >
                    {item.name}
                  </Link>
                  <p className="mt-1 text-sm text-muted">
                    {formatPrice(item.price)} {t('common.each')}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <div className="qty-control">
                    <button
                      type="button"
                      className="qty-control__btn"
                      aria-label={t('cart.decreaseQty')}
                      onClick={() => updateQuantity(item.productId, item.quantity - 1)}
                    >
                      −
                    </button>
                    <span className="qty-control__value">{item.quantity}</span>
                    <button
                      type="button"
                      className="qty-control__btn"
                      aria-label={t('cart.increaseQty')}
                      onClick={() => updateQuantity(item.productId, item.quantity + 1)}
                    >
                      +
                    </button>
                  </div>

                  <p className="text-sm font-medium">{formatPrice(item.price * item.quantity)}</p>

                  <button
                    type="button"
                    className="text-danger-btn"
                    onClick={() => removeItem(item.productId)}
                  >
                    {t('common.remove')}
                  </button>
                </div>
              </div>
            </li>
          )
        })}
      </ul>

      <div className="card mt-8 p-5">
        <div className="flex items-center justify-between">
          <span className="text-sm text-muted">{t('common.total')}</span>
          <span className="text-xl font-semibold">{formatPrice(total)}</span>
        </div>

        {checkoutStep === 'idle' && (
          <button
            type="button"
            onClick={handleStartCheckout}
            className="btn btn-primary btn-block mt-5"
          >
            {t('cart.sendOrder')}
          </button>
        )}

        {checkoutStep === 'checkout' && (
          <CheckoutContactForm
            activeTab={activeTab}
            onTabChange={handleTabChange}
            customerName={customerName}
            onCustomerNameChange={setCustomerName}
            phoneCountryCode={phoneCountryCode}
            onPhoneCountryCodeChange={setPhoneCountryCode}
            contactValue={contactValue}
            onContactChange={setContactValue}
            onSubmit={handleSendOrder}
            onCancel={handleCancelCheckout}
            submitting={submitting}
            checkoutError={checkoutError}
          />
        )}
      </div>

      <Link to={`/shop/${shopSlug}`} className="link mt-6 inline-block text-sm">
        {t('cart.continueShopping')}
      </Link>
    </div>
  )
}
