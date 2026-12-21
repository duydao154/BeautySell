import { useI18n } from '@/i18n/useI18n'
import { formatPrice } from '@/utils/format'

/**
 * Totals and the save button. Sticky footer on phones, sticky side panel on wide screens.
 * @param {{ productCount: number, units: number, appTotal: number, total: number | null, saving: boolean, canSave: boolean, onSave: () => void }} props
 */
export default function SaleSummary({ productCount, units, appTotal, total, saving, canSave, onSave }) {
  const { t } = useI18n()
  const difference = total === null ? null : Math.round((total - appTotal) * 100) / 100

  return (
    <aside className="card sticky bottom-3 z-10 p-4 lg:top-6 lg:bottom-auto lg:p-5">
      <h2 className="mb-3 hidden text-base font-semibold lg:block">{t('outsideSale.summary')}</h2>

      <dl className="space-y-1.5 text-sm text-muted">
        <div className="flex justify-between lg:hidden">
          <dt>{t('outsideSale.linesSummary', { products: productCount, units })}</dt>
          <dd>
            {t('outsideSale.atAppPrices')} {formatPrice(appTotal)}
          </dd>
        </div>
        <div className="hidden justify-between lg:flex">
          <dt>{t('outsideSale.productsCount')}</dt>
          <dd>{productCount}</dd>
        </div>
        <div className="hidden justify-between lg:flex">
          <dt>{t('outsideSale.units')}</dt>
          <dd>{units}</dd>
        </div>
        <div className="hidden justify-between lg:flex">
          <dt>{t('outsideSale.atAppPrices')}</dt>
          <dd>{formatPrice(appTotal)}</dd>
        </div>
        {difference !== null && difference !== 0 && (
          <div className="hidden justify-between lg:flex">
            <dt>{t('outsideSale.difference')}</dt>
            <dd className={difference > 0 ? 'text-[var(--color-gain)]' : 'text-[var(--color-loss)]'}>
              {difference > 0 ? '+' : '−'}
              {formatPrice(Math.abs(difference))}
            </dd>
          </div>
        )}
        <div className="flex justify-between border-[var(--color-border)] pt-2 text-lg font-semibold text-[var(--color-text)] lg:mt-2 lg:border-t lg:pt-3 lg:text-xl">
          <dt>{t('outsideSale.total')}</dt>
          <dd>{total === null ? '—' : formatPrice(total)}</dd>
        </div>
      </dl>

      <button
        type="button"
        onClick={onSave}
        disabled={!canSave || saving}
        className="btn btn-primary btn-block btn-lg mt-3"
      >
        {saving ? t('outsideSale.saving') : t('outsideSale.save')}
      </button>
      <p className="mt-3 hidden text-xs leading-relaxed text-muted lg:block">{t('outsideSale.note')}</p>
    </aside>
  )
}
