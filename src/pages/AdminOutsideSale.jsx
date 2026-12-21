import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import ProductAutocomplete from '@/components/outside-sale/ProductAutocomplete'
import SaleLine from '@/components/outside-sale/SaleLine'
import SaleSummary from '@/components/outside-sale/SaleSummary'
import BackButton from '@/components/ui/BackButton'
import { useShop } from '@/hooks/useShop'
import { useI18n } from '@/i18n/useI18n'
import { createOfflineSale } from '@/utils/offlineSales'
import { freeStock, parsePrice, sumMoney, todayIso } from '@/utils/outsideSale'

function lineFromProduct(product) {
  const appPrice = Number(product.price)
  return {
    productId: product.id,
    name: product.name,
    imageUrl: product.image_url,
    appPrice,
    stockQty: product.quantity,
    reserved: product.reserved_quantity ?? 0,
    freeQty: freeStock(product),
    quantity: 1,
    priceText: appPrice.toFixed(2),
  }
}

export default function AdminOutsideSale() {
  const { t, mapError } = useI18n()
  const { shopId } = useShop()
  const navigate = useNavigate()
  const [today] = useState(todayIso)
  const [soldOn, setSoldOn] = useState(today)
  const [customerName, setCustomerName] = useState('')
  const [lines, setLines] = useState([])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const prices = lines.map((line) => parsePrice(line.priceText))
  const allPricesValid = prices.every((price) => price !== null)
  const units = lines.reduce((sum, line) => sum + line.quantity, 0)
  const appTotal = sumMoney(lines.map((line) => line.appPrice * line.quantity))
  const total = allPricesValid ? sumMoney(lines.map((line, index) => prices[index] * line.quantity)) : null
  const dateValid = Boolean(soldOn) && soldOn <= today
  const canSave = lines.length > 0 && allPricesValid && dateValid

  function handlePick(product) {
    setLines((current) => {
      const existing = current.find((line) => line.productId === product.id)
      if (!existing) return [...current, lineFromProduct(product)]
      return current.map((line) =>
        line === existing ? { ...line, quantity: Math.min(line.quantity + 1, line.freeQty) } : line,
      )
    })
  }

  function updateLine(productId, patch) {
    setLines((current) => current.map((line) => (line.productId === productId ? { ...line, ...patch } : line)))
  }

  function removeLine(productId) {
    setLines((current) => current.filter((line) => line.productId !== productId))
  }

  async function handleSave() {
    if (!canSave || saving) return
    setSaving(true)
    setError('')
    try {
      const reference = await createOfflineSale({
        shopId,
        soldOn,
        customerName,
        lines: lines.map((line, index) => ({ productId: line.productId, quantity: line.quantity, price: prices[index] })),
      })
      navigate('/admin/orders', { state: { savedReference: reference } })
    } catch (saveError) {
      setError(mapError(saveError))
      setSaving(false)
    }
  }

  return (
    <div className="mx-auto max-w-6xl">
      <BackButton to="/admin/orders">{t('outsideSale.back')}</BackButton>
      <h1 className="page-title mt-2">{t('outsideSale.title')}</h1>

      <div className="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-6">
        <div className="space-y-5">
          <section className="grid grid-cols-2 gap-3 card-lg lg:grid-cols-[200px_1fr] lg:gap-4 lg:p-5">
            <div>
              <label className="label" htmlFor="sold-on">
                {t('outsideSale.saleDate')}
              </label>
              <input
                id="sold-on"
                type="date"
                max={today}
                value={soldOn}
                onChange={(event) => setSoldOn(event.target.value)}
                aria-invalid={!dateValid}
                className={`input ${dateValid ? '' : 'input--error'}`}
              />
              {!dateValid && <p className="field-error">{t('errors.invalid_sale_date')}</p>}
            </div>
            <div>
              <label className="label" htmlFor="customer-name">
                {t('outsideSale.customer')} <span className="font-normal text-muted">{t('outsideSale.optional')}</span>
              </label>
              <input
                id="customer-name"
                type="text"
                autoComplete="off"
                value={customerName}
                onChange={(event) => setCustomerName(event.target.value)}
                className="input"
              />
            </div>
          </section>

          <section className="space-y-3 card-lg lg:p-5">
            <h2 className="text-sm font-semibold text-muted lg:text-base lg:text-[var(--color-text)]">
              {t('outsideSale.products')}
            </h2>
            <ProductAutocomplete shopId={shopId} onPick={handlePick} />

            {error && (
              <div role="alert" className="alert-error">
                {error}
              </div>
            )}

            {lines.length === 0 ? (
              <p className="rounded-[var(--radius-md)] border border-dashed border-[var(--color-border)] p-5 text-center text-sm text-muted">
                {t('outsideSale.emptyLines')}
              </p>
            ) : (
              <div>
                <div
                  aria-hidden="true"
                  className="hidden border-b border-[var(--color-border)] px-3 pb-2 text-xs font-medium text-muted lg:grid lg:grid-cols-[minmax(0,1fr)_auto_8rem_6rem_2rem] lg:gap-4"
                >
                  <span>{t('outsideSale.products')}</span>
                  <span className="w-[7.5rem]">{t('outsideSale.qty')}</span>
                  <span className="text-right">{t('outsideSale.priceEach')}</span>
                  <span className="text-right">{t('outsideSale.lineTotal')}</span>
                  <span />
                </div>
                <ul className="space-y-3 lg:space-y-0">
                  {lines.map((line) => (
                    <SaleLine
                      key={line.productId}
                      line={line}
                      onChange={(patch) => updateLine(line.productId, patch)}
                      onRemove={() => removeLine(line.productId)}
                    />
                  ))}
                </ul>
              </div>
            )}
          </section>
        </div>

        <SaleSummary
          productCount={lines.length}
          units={units}
          appTotal={appTotal}
          total={total}
          saving={saving}
          canSave={canSave}
          onSave={handleSave}
        />
      </div>
    </div>
  )
}
