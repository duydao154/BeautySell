import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import ShopForm from '@/components/shops/ShopForm'
import BackButton from '@/components/ui/BackButton'
import { useShop } from '@/hooks/useShop'
import { useI18n } from '@/i18n/useI18n'
import { fetchAllShopsWithOwners, updateShop } from '@/utils/shops'

export default function AdminShopEdit() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { t, mapError } = useI18n()
  const { shopId, reloadShop } = useShop()
  const [shop, setShop] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false

    async function load() {
      setLoading(true)
      setError('')
      try {
        const shops = await fetchAllShopsWithOwners()
        if (!cancelled) setShop(shops.find((item) => item.id === id) ?? null)
      } catch (queryError) {
        if (!cancelled) setError(mapError(queryError))
      }
      if (!cancelled) setLoading(false)
    }

    load()
    return () => {
      cancelled = true
    }
  }, [id, mapError])

  async function handleSubmit(values) {
    await updateShop(id, values)
    if (id === shopId) reloadShop()
    navigate('/admin/shops')
  }

  if (loading) return <p className="text-sm text-muted">{t('shops.loading')}</p>

  return (
    <div>
      <BackButton to="/admin/shops">{t('shops.backToShops')}</BackButton>
      <h1 className="page-title mt-2">{t('shops.editTitle')}</h1>
      {error || !shop ? (
        <p className="field-error mt-4">{error || t('shop.notFound')}</p>
      ) : (
        <div className="mt-6">
          <ShopForm shop={shop} onSubmit={handleSubmit} />
        </div>
      )}
    </div>
  )
}
