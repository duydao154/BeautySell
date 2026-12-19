import { Link } from 'react-router-dom'
import { useAddToCart } from '@/hooks/useAddToCart'
import { useFormatPrice } from '@/hooks/useFormatPrice'
import { useI18n } from '@/i18n/useI18n'
import { getProductImageUrl } from '@/utils/storage'

export default function ProductCard({ product, shopId, shopSlug }) {
  const { t } = useI18n()
  const formatPrice = useFormatPrice()
  const addToCart = useAddToCart()
  const isSoldOut = product.status === 'sold_out'
  const imageUrl = getProductImageUrl(product.image_url)

  function handleQuickAdd() {
    addToCart({
      productId: product.id,
      shopId,
      shopSlug,
      name: product.name,
      price: product.price,
      image_url: product.image_url,
    })
  }

  // The quick-add button sits beside the link, not inside it: a button nested in a link is invalid HTML.
  return (
    <div className={`card card-link relative overflow-hidden ${isSoldOut ? 'card-muted' : ''}`}>
      <Link to={`/shop/${shopSlug}/product/${product.id}`} className="block text-inherit no-underline">
        <div className="relative aspect-square bg-[color-mix(in_srgb,var(--color-border)_50%,white)]">
          {imageUrl ? (
            <img src={imageUrl} alt={product.name} className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full items-center justify-center text-sm text-muted">
              {t('common.noImage')}
            </div>
          )}
          {isSoldOut && (
            <span className="badge badge-sold-out absolute left-3 top-3">{t('product.soldOut')}</span>
          )}
        </div>
        <div className="p-3 sm:p-4">
          <h3 className="text-sm font-medium sm:text-base">{product.name}</h3>
          <p className="mt-1 text-sm text-muted">{formatPrice(product.price)}</p>
        </div>
      </Link>

      {!isSoldOut && shopId && (
        // Overlay matching the square image, so the button lands on the image's bottom-right corner.
        <div className="pointer-events-none absolute inset-x-0 top-0 aspect-square">
          <button
            type="button"
            onClick={handleQuickAdd}
            className="quick-add pointer-events-auto"
            aria-label={`${t('product.addToCart')}: ${product.name}`}
            title={t('product.addToCart')}
          >
            +
          </button>
        </div>
      )}
    </div>
  )
}
