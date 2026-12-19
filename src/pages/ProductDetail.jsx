import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import BackButton from '@/components/ui/BackButton'
import { useAddToCart } from '@/hooks/useAddToCart'
import { useFormatPrice } from '@/hooks/useFormatPrice'
import { useI18n } from '@/i18n/useI18n'
import { fetchPublicProduct } from '@/utils/products'
import { fetchShopIdBySlug } from '@/utils/shops'
import { getProductImageUrl } from '@/utils/storage'

export default function ProductDetail() {
  const { slug, productId } = useParams()
  const { t, mapError } = useI18n()
  const [product, setProduct] = useState(null)
  const [shopId, setShopId] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [quantity, setQuantity] = useState(1)
  const addToCart = useAddToCart()
  const formatPrice = useFormatPrice()

  useEffect(() => {
    let cancelled = false

    async function loadProduct() {
      setLoading(true)
      setError('')
      setProduct(null)
      setShopId(null)
      setQuantity(1)

      try {
        const [productData, resolvedShopId] = await Promise.all([
          fetchPublicProduct(slug, productId),
          fetchShopIdBySlug(slug),
        ])

        if (cancelled) return

        setProduct(productData)
        setShopId(resolvedShopId)
      } catch (queryError) {
        if (!cancelled) setError(mapError(queryError))
      }

      if (!cancelled) setLoading(false)
    }

    loadProduct()
  }, [slug, productId, mapError])

  if (loading) {
    return (
      <div className="px-6 py-10">
        <p className="text-sm text-muted">{t('product.loading')}</p>
      </div>
    )
  }

  if (error) {
    return (
      <div className="px-6 py-10">
        <div role="alert" className="alert-error">
          {error}
        </div>
      </div>
    )
  }

  if (!product) {
    return (
      <div className="px-6 py-10">
        <h1 className="page-title">{t('product.notFound')}</h1>
        <BackButton to={`/shop/${slug}`} className="mt-4">
          {t('product.backToShop')}
        </BackButton>
      </div>
    )
  }

  const isSoldOut = product.status === 'sold_out'
  const imageUrl = getProductImageUrl(product.image_url)

  function handleAddToCart() {
    if (!shopId) return

    const added = addToCart({
      productId: product.id,
      shopId,
      shopSlug: slug,
      name: product.name,
      price: product.price,
      image_url: product.image_url,
      quantity,
    })

    if (added) setQuantity(1)
  }

  return (
    <div className="px-6 py-10">
      <BackButton to={`/shop/${slug}`}>
        {t('product.backToShop')}
      </BackButton>

      <div className="mt-6 grid gap-8 lg:grid-cols-2 lg:items-start">
        <div className="card relative aspect-square w-full shrink-0 overflow-hidden p-0">
          {imageUrl ? (
            <img
              src={imageUrl}
              alt={product.name}
              className={`h-full w-full object-cover ${isSoldOut ? 'card-muted' : ''}`}
            />
          ) : (
            <div className="flex h-full items-center justify-center text-sm text-muted">
              {t('common.noImage')}
            </div>
          )}
          {isSoldOut && (
            <span className="badge badge-sold-out absolute left-4 top-4">{t('product.soldOut')}</span>
          )}
        </div>

        <div className="flex flex-col">
          <h1 className="page-title">{product.name}</h1>
          <p className="mt-3 text-2xl font-semibold">{formatPrice(product.price)}</p>

          {isSoldOut ? (
            <p className="mt-6 text-sm font-medium text-muted">{t('product.soldOutMessage')}</p>
          ) : (
            <div className="mt-6 flex items-center gap-3">
              <div className="qty-control qty-control--lg" role="group" aria-label={t('common.quantity')}>
                <button
                  type="button"
                  className="qty-control__btn"
                  onClick={() => setQuantity((current) => Math.max(1, current - 1))}
                  disabled={quantity <= 1}
                  aria-label={t('cart.decreaseQty')}
                >
                  −
                </button>
                <output className="qty-control__value" aria-live="polite">{quantity}</output>
                <button
                  type="button"
                  className="qty-control__btn"
                  onClick={() => setQuantity((current) => current + 1)}
                  aria-label={t('cart.increaseQty')}
                >
                  +
                </button>
              </div>
              <button
                type="button"
                disabled={!shopId}
                onClick={handleAddToCart}
                className="btn btn-primary btn-lg flex-1"
              >
                {t('product.addToCart')}
              </button>
            </div>
          )}

          {product.external_link && (
            <a
              href={product.external_link}
              target="_blank"
              rel="noopener noreferrer"
              className="link mt-4 self-start text-sm"
            >
              {t('product.viewOriginalListing')}
            </a>
          )}

          {product.description && (
            <p className="mt-6 whitespace-pre-wrap border-t border-[var(--color-border)] pt-6 text-sm leading-relaxed text-muted">
              {product.description}
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
