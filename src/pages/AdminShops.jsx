import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import ConfirmModal from '@/components/ui/ConfirmModal'
import { useShop } from '@/hooks/useShop'
import { useI18n } from '@/i18n/useI18n'
import { deleteShop, fetchAllShopsWithOwners } from '@/utils/shops'

// Superuser home: every shop, with manage / storefront / edit / delete.
export default function AdminShops() {
  const navigate = useNavigate()
  const { t, mapError } = useI18n()
  const { shopId, switchShop } = useShop()
  const [shops, setShops] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [pendingDelete, setPendingDelete] = useState(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    let cancelled = false

    async function load() {
      setLoading(true)
      setError('')
      try {
        const data = await fetchAllShopsWithOwners()
        if (!cancelled) setShops(data)
      } catch (queryError) {
        if (!cancelled) {
          setError(mapError(queryError))
          setShops([])
        }
      }
      if (!cancelled) setLoading(false)
    }

    load()
    return () => {
      cancelled = true
    }
  }, [mapError])

  function handleManage(shop) {
    switchShop(shop.id)
    navigate('/admin')
  }

  async function handleConfirmDelete() {
    const shop = pendingDelete
    setDeleting(true)
    setError('')
    try {
      await deleteShop(shop.id)
      setShops((current) => current.filter((item) => item.id !== shop.id))
      if (shop.id === shopId) switchShop(null)
    } catch (deleteError) {
      setError(mapError(deleteError))
    }
    setDeleting(false)
    setPendingDelete(null)
  }

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="page-title">{t('shops.title')}</h1>
          <p className="mt-1 text-sm text-muted">{t('shops.subtitle')}</p>
        </div>
        <Link to="/admin/shops/new" className="btn btn-primary">
          {t('shops.add')}
        </Link>
      </div>

      {error && (
        <div role="alert" className="alert-error mb-6">
          {error}
        </div>
      )}

      {loading ? (
        <p className="text-sm text-muted">{t('shops.loading')}</p>
      ) : shops.length === 0 ? (
        <p className="text-sm text-muted">{t('shops.empty')}</p>
      ) : (
        <div className="table-wrap table-wrap--stack">
          <table className="table table--stack">
            <thead>
              <tr>
                <th>{t('common.name')}</th>
                <th>{t('shops.slug')}</th>
                <th>{t('shops.owner')}</th>
                <th style={{ textAlign: 'right' }}>{t('common.actions')}</th>
              </tr>
            </thead>
            <tbody>
              {shops.map((shop) => (
                <tr key={shop.id}>
                  <td className="stack-title">
                    <div className="font-medium">{shop.name}</div>
                    {shop.id === shopId && <div className="text-xs text-muted">{t('shops.active')}</div>}
                  </td>
                  <td className="text-muted" data-label={t('shops.slug')}>
                    /{shop.slug}
                  </td>
                  <td className="text-muted" data-label={t('shops.owner')}>
                    {shop.owner_email ?? t('common.emDash')}
                  </td>
                  <td className="stack-actions whitespace-nowrap" style={{ textAlign: 'right' }}>
                    <button type="button" onClick={() => handleManage(shop)} className="link row-action text-sm">
                      {t('shops.manage')}
                    </button>
                    <Link
                      to={`/shop/${shop.slug}`}
                      target="_blank"
                      rel="noreferrer"
                      className="link row-action ml-4 text-sm"
                    >
                      {t('shops.storefront')}
                    </Link>
                    <Link to={`/admin/shops/${shop.id}/edit`} className="link row-action ml-4 text-sm">
                      {t('common.edit')}
                    </Link>
                    <button
                      type="button"
                      onClick={() => setPendingDelete(shop)}
                      className="text-danger-btn row-action ml-4"
                    >
                      {t('common.delete')}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmModal
        open={pendingDelete !== null}
        title={t('shops.deleteTitle')}
        message={t('shops.deleteMessage', { name: pendingDelete?.name ?? '' })}
        cancelLabel={t('common.cancel')}
        confirmLabel={t('common.delete')}
        onCancel={() => setPendingDelete(null)}
        onConfirm={handleConfirmDelete}
        confirming={deleting}
      />
    </div>
  )
}
