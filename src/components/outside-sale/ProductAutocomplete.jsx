import { useEffect, useId, useRef, useState } from 'react'
import ProductThumb from '@/components/products/ProductThumb'
import { useProductSuggestions } from '@/hooks/useProductSuggestions'
import { useI18n } from '@/i18n/useI18n'
import { formatPrice } from '@/utils/format'
import { freeStock } from '@/utils/outsideSale'
import { eanFragment, nameWordPatterns } from '@/utils/productSearch'

/** Wraps the typed words (accent-insensitive) in <mark>. */
function HighlightedName({ name, query }) {
  const patterns = eanFragment(query) ? [] : nameWordPatterns(query)
  if (patterns.length === 0) return name

  const matcher = new RegExp(`(${patterns.join('|')})`, 'gi')
  return name.split(matcher).map((part, index) =>
    index % 2 === 1 ? <mark key={index}>{part}</mark> : part,
  )
}

/**
 * Product search box with server-side suggestions.
 * @param {{ shopId: string, onPick: (product: object) => void }} props
 */
export default function ProductAutocomplete({ shopId, onPick }) {
  const { t } = useI18n()
  const listId = useId()
  const rootRef = useRef(null)
  const inputRef = useRef(null)
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState({ query: '', index: -1 })
  const { results, total, loading, resultsQuery } = useProductSuggestions(shopId, query)

  const enabled = results.map((product) => freeStock(product) > 0)
  const firstEnabled = enabled.indexOf(true)
  const activeIndex = active.query === resultsQuery && active.index >= 0 ? active.index : firstEnabled
  const showList = open && query.trim().length >= 2

  useEffect(() => {
    function handlePointerDown(event) {
      if (!rootRef.current?.contains(event.target)) setOpen(false)
    }
    document.addEventListener('mousedown', handlePointerDown)
    return () => document.removeEventListener('mousedown', handlePointerDown)
  }, [])

  function pick(product) {
    if (!product || freeStock(product) <= 0) return
    onPick(product)
    setQuery('')
    setActive({ query: '', index: -1 })
    inputRef.current?.focus()
  }

  function move(step) {
    if (firstEnabled < 0) return
    let index = activeIndex
    for (let tries = 0; tries < results.length; tries += 1) {
      index = (index + step + results.length) % results.length
      if (enabled[index]) break
    }
    setActive({ query: resultsQuery, index })
  }

  function handleKeyDown(event) {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setOpen(true)
      move(1)
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      move(-1)
    } else if (event.key === 'Enter') {
      if (showList) {
        event.preventDefault()
        pick(results[activeIndex])
      }
    } else if (event.key === 'Escape') {
      setOpen(false)
    }
  }

  const optionId = (index) => `${listId}-option-${index}`

  return (
    <div ref={rootRef} className="relative">
      <span aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted">
        ⌕
      </span>
      <input
        ref={inputRef}
        type="search"
        role="combobox"
        aria-label={t('outsideSale.searchLabel')}
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={showList && activeIndex >= 0 ? optionId(activeIndex) : undefined}
        autoComplete="off"
        value={query}
        placeholder={t('outsideSale.searchPlaceholder')}
        onChange={(event) => {
          setQuery(event.target.value)
          setOpen(true)
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={handleKeyDown}
        className="input pl-8 pr-9"
      />
      {loading && showList && (
        <span
          aria-hidden="true"
          className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin rounded-full border-2 border-[var(--color-border)] border-t-[var(--color-primary)]"
        />
      )}

      {showList && (
        <div className="card absolute left-0 right-0 top-full z-20 mt-1 overflow-hidden">
          <ul id={listId} role="listbox" aria-label={t('outsideSale.products')} className="max-h-96 overflow-y-auto">
            {results.map((product, index) => {
              const free = freeStock(product)
              const disabled = free <= 0
              return (
                <li
                  key={product.id}
                  id={optionId(index)}
                  role="option"
                  aria-selected={index === activeIndex}
                  aria-disabled={disabled}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => pick(product)}
                  onMouseEnter={() => !disabled && setActive({ query: resultsQuery, index })}
                  className={`flex items-center gap-3 border-b border-[var(--color-border)] px-3 py-2 text-sm last:border-b-0 ${
                    disabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'
                  } ${index === activeIndex ? 'bg-[color-mix(in_srgb,var(--color-primary)_8%,white)]' : ''}`}
                >
                  <ProductThumb imageUrl={product.image_url} name={product.name} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">
                      <HighlightedName name={product.name} query={resultsQuery} />
                    </p>
                    {product.ean && <p className="font-mono text-xs text-muted">{product.ean}</p>}
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-semibold">{formatPrice(product.price)}</p>
                    <p className="text-xs text-muted">
                      {disabled ? t('outsideSale.soldOut') : t('outsideSale.free', { count: free })}
                    </p>
                  </div>
                </li>
              )
            })}
          </ul>
          {!loading && results.length === 0 && (
            <p className="px-3 py-3 text-sm text-muted">{t('outsideSale.noMatches')}</p>
          )}
          {loading && results.length === 0 && (
            <p className="px-3 py-3 text-sm text-muted">{t('outsideSale.searching')}</p>
          )}
          {results.length > 0 && (
            <div className="flex justify-between bg-[var(--color-bg)] px-3 py-2 text-xs text-muted">
              <span className="hidden lg:inline">{t('outsideSale.keyHints')}</span>
              <span className="ml-auto">{t('outsideSale.matches', { count: total })}</span>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
