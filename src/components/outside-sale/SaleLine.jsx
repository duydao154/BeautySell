import { useEffect, useId, useState } from 'react'
import ProductThumb from '@/components/products/ProductThumb'
import { useI18n } from '@/i18n/useI18n'
import { formatPrice } from '@/utils/format'
import { clampQuantity, effectivePrice, stepperBlock } from '@/utils/outsideSale'

/**
 * One product line of an outside sale. Card on phones, table row on wide screens.
 * @param {{ line: object, onChange: (patch: object) => void, onRemove: () => void }} props
 */
export default function SaleLine({ line, onChange, onRemove }) {
  const { t } = useI18n()
  // What the owner is typing; committed on blur so clearing the field doesn't snap to 1.
  const [quantityDraft, setQuantityDraft] = useState(null)
  const price = effectivePrice(line.priceText, line.appPrice)
  const priceInvalid = price === null
  const blocked = stepperBlock(line.quantity, line.freeQty)
  // The blocked button whose reason is showing. `sticky` = opened by a tap, so it hides itself.
  const [tip, setTip] = useState(null)
  const tipId = useId()

  useEffect(() => {
    if (!tip?.sticky) return undefined
    const timer = setTimeout(() => setTip(null), 2500)
    return () => clearTimeout(timer)
  }, [tip])

  const tipText = tip && {
    minimum: t('outsideSale.minimumHint'),
    stock: t('outsideSale.stockHint', { count: line.freeQty }),
  }[blocked[tip.button]]

  function showTip(button, sticky) {
    if (blocked[button]) setTip({ button, sticky })
  }

  function hideTip() {
    setTip(null)
  }

  function step(button, delta) {
    if (blocked[button]) {
      showTip(button, true)
      return
    }
    hideTip()
    setQuantity(line.quantity + delta)
  }

  function stepButtonProps(button, delta) {
    return {
      type: 'button',
      onClick: () => step(button, delta),
      onMouseEnter: () => showTip(button, false),
      onMouseLeave: () => hideTip(),
      onBlur: () => hideTip(),
      'aria-disabled': Boolean(blocked[button]),
      'aria-describedby': blocked[button] ? tipId : undefined,
      className: `h-10 w-10 ${
        blocked[button] ? 'cursor-not-allowed bg-[var(--color-bg)] text-[var(--color-text-muted)] opacity-50' : ''
      }`,
    }
  }
  const lineTotal = priceInvalid ? null : Math.round(price * line.quantity * 100) / 100

  function setQuantity(value) {
    setQuantityDraft(null)
    onChange({ quantity: clampQuantity(value, line.freeQty) ?? line.quantity })
  }

  function handleQuantityTyping(text) {
    setQuantityDraft(text)
    const quantity = clampQuantity(text, line.freeQty)
    if (quantity !== null && String(quantity) === text.trim()) onChange({ quantity })
  }

  return (
    <li className="card grid gap-3 p-3 lg:grid-cols-[minmax(0,1fr)_auto_8rem_6rem_2rem] lg:items-start lg:gap-4 lg:rounded-none lg:border-0 lg:border-b lg:p-3 lg:shadow-none">
      <div className="flex min-w-0 items-start gap-3">
        <ProductThumb imageUrl={line.imageUrl} name={line.name} />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium leading-snug">{line.name}</p>
        </div>
        <button
          type="button"
          onClick={onRemove}
          aria-label={t('outsideSale.remove', { name: line.name })}
          className="-mr-1 -mt-1 flex h-9 w-9 shrink-0 items-center justify-center text-lg text-muted lg:hidden"
        >
          ×
        </button>
      </div>

      <div className="flex items-end gap-3 lg:contents">
        <div className="relative">
          <span className="label lg:sr-only">{t('outsideSale.qty')}</span>
          {tipText && (
            <span
              id={tipId}
              role="tooltip"
              className={`absolute bottom-full z-20 mb-2 w-max max-w-56 rounded-[var(--radius-sm)] bg-[var(--color-text)] px-3 py-2 text-xs leading-snug text-white shadow-lg ${
                tip.button === 'increase' ? 'left-10' : 'left-0'
              }`}
            >
              {tipText}
            </span>
          )}
          <div className="inline-flex overflow-hidden rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)]">
            <button {...stepButtonProps('decrease', -1)} aria-label={t('outsideSale.decrease')}>
              −
            </button>
            <input
              type="text"
              inputMode="numeric"
              aria-label={t('outsideSale.qty')}
              value={quantityDraft ?? line.quantity}
              onChange={(event) => handleQuantityTyping(event.target.value)}
              onBlur={() => quantityDraft !== null && setQuantity(quantityDraft)}
              className="h-10 w-10 border-x border-[var(--color-border)] text-center text-sm font-semibold"
            />
            <button {...stepButtonProps('increase', 1)} aria-label={t('outsideSale.increase')}>
              ＋
            </button>
          </div>
        </div>

        <div className="flex-1 lg:flex-none">
          <label className="label lg:sr-only" htmlFor={`price-${line.productId}`}>
            {t('outsideSale.priceEach')}
          </label>
          <div className="relative">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted">€</span>
            <input
              id={`price-${line.productId}`}
              type="text"
              inputMode="decimal"
              value={line.priceText}
              placeholder={line.appPrice.toFixed(2)}
              onChange={(event) => onChange({ priceText: event.target.value })}
              aria-invalid={priceInvalid}
              className={`input pl-7 text-right font-semibold ${priceInvalid ? 'input--error' : ''}`}
            />
          </div>
          {priceInvalid && <p className="mt-1 text-xs text-[var(--color-loss)]">{t('outsideSale.invalidPrice')}</p>}
        </div>

        <p className="min-w-16 pb-2.5 text-right text-sm font-semibold lg:pb-0 lg:pt-2.5">
          <span className="sr-only">{t('outsideSale.lineTotal')} </span>
          {lineTotal === null ? '—' : formatPrice(lineTotal)}
        </p>

        <button
          type="button"
          onClick={onRemove}
          aria-label={t('outsideSale.remove', { name: line.name })}
          className="hidden h-10 w-8 items-center justify-center text-lg text-muted lg:flex"
        >
          ×
        </button>
      </div>
    </li>
  )
}
