import { useCallback, useState } from 'react'
import { Link } from 'react-router-dom'
import ProductsTable from '@/components/products/ProductsTable'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { usePagedProducts } from '@/hooks/usePagedProducts'
import { useShop } from '@/hooks/useShop'
import { useI18n } from '@/i18n/useI18n'
import { deleteProduct, fetchAdminProducts } from '@/utils/products'

export default function AdminProducts() {
  const { t, mapError } = useI18n()
  const { shopId } = useShop()
  const [deletingId, setDeletingId] = useState(null)
  const [searchInput, setSearchInput] = useState('')
  const search = useDebouncedValue(searchInput.trim(), 300)

  const fetchPage = useCallback(
    (page) => fetchAdminProducts({ shopId, search, page }),
    [shopId, search],
  )

  const {
    items: products,
    total,
    loading,
    loadingMore,
    error,
    setError,
    hasMore,
    loadMore,
    removeItem,
  } = usePagedProducts(fetchPage, { onError: mapError })

  async function handleDelete(product) {
    if (!window.confirm(t('admin.deleteProductConfirm', { name: product.name }))) {
      return
    }

    setDeletingId(product.id)

    try {
      await deleteProduct(product.id)
      removeItem(product.id)
    } catch (deleteError) {
      setError(mapError(deleteError))
    } finally {
      setDeletingId(null)
    }
  }

  const firstLoad = loading && products.length === 0 && !search && !searchInput

  if (firstLoad) {
    return <p className="text-sm text-muted">{t('admin.loadingProducts')}</p>
  }

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h1 className="page-title">{t('nav.products')}</h1>
        <div className="flex flex-wrap gap-3">
          <input
            id="product-search"
            type="search"
            className="input product-search"
            placeholder={t('admin.searchProducts')}
            aria-label={t('admin.searchProducts')}
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
          />
          <Link to="/admin/products/import" className="btn btn-outline">
            {t('admin.bulkImportTitle')}
          </Link>
          <Link to="/admin/products/new" className="btn btn-primary">
            {t('admin.addProduct')}
          </Link>
        </div>
      </div>

      {error && (
        <div role="alert" className="alert-error mb-4">
          {error}
        </div>
      )}

      {loading && products.length === 0 ? (
        <p className="text-sm text-muted">{t('admin.loadingProducts')}</p>
      ) : products.length === 0 ? (
        <p className="text-sm text-muted">
          {search ? t('admin.noSearchResults') : t('admin.noProducts')}
        </p>
      ) : (
        <>
          <p className="mb-3 text-xs text-muted" aria-live="polite">
            {t('shop.resultCount', { shown: products.length, total })}
          </p>
          <div aria-busy={loading} style={{ opacity: loading ? 0.6 : 1 }}>
            <ProductsTable products={products} deletingId={deletingId} onDelete={handleDelete} />
          </div>
          {hasMore && (
            <div className="mt-6 flex justify-center">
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
    </div>
  )
}
