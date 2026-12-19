import { useNavigate } from 'react-router-dom'
import ShopForm from '@/components/shops/ShopForm'
import BackButton from '@/components/ui/BackButton'
import { useI18n } from '@/i18n/useI18n'
import { createShop } from '@/utils/shops'

export default function AdminShopNew() {
  const navigate = useNavigate()
  const { t } = useI18n()

  async function handleSubmit(values) {
    await createShop(values)
    navigate('/admin/shops')
  }

  return (
    <div>
      <BackButton to="/admin/shops">{t('shops.backToShops')}</BackButton>
      <h1 className="page-title mt-2">{t('shops.newTitle')}</h1>
      <div className="mt-6">
        <ShopForm onSubmit={handleSubmit} />
      </div>
    </div>
  )
}
