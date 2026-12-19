import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import BackButton from '@/components/ui/BackButton'
import CategoryFilterChips from '@/components/storefront/CategoryFilterChips'
import ProductCard from '@/components/products/ProductCard'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { usePagedProducts } from '@/hooks/usePagedProducts'
import { useI18n } from '@/i18n/useI18n'
import { fetchPublicCategoryNames, fetchPublicProductsByShopSlug } from '@/utils/products'
import { fetchShopBySlug } from '@/utils/shops'

export default function ShopStorefront() {
  const { slug } = useParams()
  const { t, mapError } = useI18n()
  const [searchParams, setSearchParams] = useSearchParams()
  const [shop, setShop] = useState(null)
  const [categories, setCategories] = useState([])
  const [shopLoading, setShopLoading] = useState(true)
  const [shopError, setShopError] = useState('')
  const [searchInput, setSearchInput] = useState(() => searchParams.get('q') ?? '')
  const search = useDebouncedValue(searchInput.trim(), 300)

  useEffect(() => {
    let cancelled = false

    async function loadShop() {
      setShopLoading(true)
      setShopError('')
      setShop(null)
      setCategories([])

      try {
        const shopData = await fetchShopBySlug(slug)
        if (cancelled) return
        setShop(shopData)

        if (shopData) {
          const names = await fetchPublicCategoryNames(slug)
          if (!cancelled) setCategories(names)
        }
      } catch (queryError) {
        if (!cancelled) setShopError(mapError(queryError))
      }

      if (!cancelled) setShopLoading(false)
    }

    loadShop()
    return () => {
      cancelled = true
    }
  }, [slug, mapError])

  const categoryParam = searchParams.get('category')

  const selectedCategory = useMemo(() => {
    if (!categoryParam) return 'all'
    if (categories.length > 0 && !categories.includes(categoryParam)) return 'all'
    return categoryParam
  }, [categoryParam, categories])

  // Keep URL params (?q=&category=) in sync with the debounced search and the valid category.
  useEffect(() => {
    const next = {}
    if (search) next.q = search
    if (selectedCategory !== 'all') next.category = selectedCategory
    const current = Object.fromEntries(searchParams.entries())
    if (current.q !== next.q || current.category !== next.category) {
      setSearchParams(next, { replace: true })
    }
  }, [search, selectedCategory, searchParams, setSearchParams])

  const fetchPage = useCallback(
    (page) => fetchPublicProductsByShopSlug(slug, { search, category: selectedCategory, page }),
    [slug, search, selectedCategory],
  )

  const {
    items: products,
    total,
    loading: productsLoading,
    loadingMore,
    error: productsError,
    hasMore,
    loadMore,
  } = usePagedProducts(fetchPage, { enabled: Boolean(shop), onError: mapError })

  function handleCategorySelect(category) {
    const next = {}
    if (search) next.q = search
    if (category !== 'all') next.category = category
    setSearchParams(next, { replace: true })
  }

  if (shopLoading) {
    return (
      <div className="px-6 py-10">
        <p className="text-sm text-muted">{t('shop.loading')}</p>
      </div>
    )
  }

  if (shopError) {
    return (
      <div className="px-6 py-10">
        <div role="alert" className="alert-error">
          {shopError}
        </div>
      </div>
    )
  }

  if (!shop) {
    return (
      <div className="px-6 py-10">
        <h1 className="page-title">{t('shop.notFound')}</h1>
        <p className="page-subtitle">{t('shop.notFoundSubtitle')}</p>
        <BackButton to="/" className="mt-4">
          {t('shop.backToShops')}
        </BackButton>
      </div>
    )
  }

  const filtering = Boolean(search) || selectedCategory !== 'all'
  const emptyShop = !productsLoading && !productsError && total === 0 && !filtering && !searchInput

  return (
    <div className="px-6 py-10">
      <Link to="/" className="link text-sm">
        {t('shop.allShops')}
      </Link>
      <h1 className="page-title mt-4">{shop.name}</h1>

      {emptyShop ? (
        <p className="mt-8 text-sm text-muted">{t('shop.noProducts')}</p>
      ) : (
        <>
          <div className="mt-6">
            <input
              id="shop-search"
              type="search"
              className="input product-search"
              placeholder={t('shop.search')}
              aria-label={t('shop.search')}
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
            />
          </div>

          <div className="mt-4">
            <CategoryFilterChips
              categories={categories}
              selectedCategory={selectedCategory}
              onSelect={handleCategorySelect}
            />
          </div>

          {productsError ? (
            <div role="alert" className="alert-error mt-6">
              {productsError}
            </div>
          ) : productsLoading && products.length === 0 ? (
            <p className="mt-8 text-sm text-muted">{t('shop.searching')}</p>
          ) : products.length === 0 ? (
            <p className="mt-8 text-sm text-muted">
              {search ? t('shop.noSearchResults') : t('shop.noProductsInCategory')}
            </p>
          ) : (
            <>
              <p className="mt-6 text-xs text-muted" aria-live="polite">
                {t('shop.resultCount', { shown: products.length, total })}
              </p>
              <div
                className="mt-3 grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-3"
                aria-busy={productsLoading}
                style={{ opacity: productsLoading ? 0.6 : 1 }}
              >
                {products.map((product) => (
                  <ProductCard key={product.id} product={product} shopId={shop.id} shopSlug={slug} />
                ))}
              </div>
              {hasMore && (
                <div className="mt-8 flex justify-center">
                  <button
                    type="button"
                    className="btn btn-outline"
                    onClick={loadMore}
                    disabled={loadingMore}
                  >
                    {loadingMore ? t('shop.loadingMore') : t('shop.loadMore')}
                  </button>
                </div>
              )}
            </>
          )}
        </>
      )}
    </div>
  )
}
