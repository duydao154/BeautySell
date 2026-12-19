import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import BackButton from '@/components/ui/BackButton'
import ProductForm from '@/components/product-form/ProductForm'
import { useShop } from '@/hooks/useShop'
import { useI18n } from '@/i18n/useI18n'
import { fetchProductById } from '@/utils/products'

export default function AdminProductEdit() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { t, mapError } = useI18n()
  const { shopId } = useShop()
  const [product, setProduct] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false

    async function loadProduct() {
      setLoading(true)
      setError('')

      try {
        const data = await fetchProductById(id)
        // A superuser may have switched shop: only edit products of the active shop.
        if (!cancelled) setProduct(data?.shop_id === shopId ? data : null)
      } catch (queryError) {
        if (!cancelled) {
          setError(mapError(queryError))
          setProduct(null)
        }
      }

      if (!cancelled) setLoading(false)
    }

    loadProduct()
  }, [id, shopId, mapError])

  if (loading) {
    return <p className="text-sm text-muted">{t('admin.loadingProduct')}</p>
  }

  if (error || !product) {
    return (
      <div>
        <BackButton to="/admin/products">
          {t('admin.backToProducts')}
        </BackButton>
        <p className="field-error mt-4">{error || t('product.notFoundAdmin')}</p>
      </div>
    )
  }

  return (
    <div>
      <BackButton to="/admin/products">
        {t('admin.backToProducts')}
      </BackButton>
      <h1 className="page-title mt-2">{t('admin.editProduct')}</h1>
      <div className="mt-6">
        <ProductForm product={product} onSaved={() => navigate('/admin/products')} />
      </div>
    </div>
  )
}
