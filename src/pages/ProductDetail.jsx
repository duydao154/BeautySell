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
  const addToCart = useAddToCart()
  const formatPrice = useFormatPrice()

  useEffect(() => {
    let cancelled = false

    async function loadProduct() {
      setLoading(true)
      setError('')
      setProduct(null)
      setShopId(null)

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

    addToCart({
      productId: product.id,
      shopId,
      shopSlug: slug,
      name: product.name,
      price: product.price,
      image_url: product.image_url,
      quantity: 1,
    })
  }

  return (
    <div className="mx-auto w-full max-w-5xl px-4 pt-4 pb-28 sm:px-6 sm:pt-10 md:pb-10">
      <BackButton to={`/shop/${slug}`}>
        {t('product.backToShop')}
      </BackButton>

      <div className="mt-3 grid gap-6 sm:mt-6 md:grid-cols-2 md:items-start lg:gap-10">
        <div className="card aspect-square w-full shrink-0 overflow-hidden bg-white p-0">
          {imageUrl ? (
            <img
              src={imageUrl}
              alt={product.name}
              className={`h-full w-full object-contain ${isSoldOut ? 'card-muted' : ''}`}
            />
          ) : (
            <div className="flex h-full items-center justify-center text-sm text-muted">
              {t('common.noImage')}
            </div>
          )}
        </div>

        <div className="flex flex-col">
          <h1 className="product-title">{product.name}</h1>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <p className="product-price">{formatPrice(product.price)}</p>
            {isSoldOut && <span className="badge badge-sold-out">{t('product.soldOutStatus')}</span>}
          </div>

          {isSoldOut ? (
            <p className="mt-6 text-sm font-medium text-muted">{t('product.soldOutMessage')}</p>
          ) : (
            <div className="buy-bar">
              <button
                type="button"
                disabled={!shopId}
                onClick={handleAddToCart}
                className="btn btn-primary btn-lg btn-block"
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
              className="link external-link mt-2 self-start text-sm"
            >
              {t('product.viewOriginalListing')}
              <svg
                className="external-link__icon"
                viewBox="0 0 20 20"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M11 4h5v5M16 4l-7 7M14 12v3a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h3" />
              </svg>
            </a>
          )}

          {product.description && (
            <p className="mt-4 max-w-prose whitespace-pre-wrap border-t border-[var(--color-border)] pt-5 text-sm leading-relaxed text-muted">
              {product.description}
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
