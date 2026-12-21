import { useEffect, useState } from 'react'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { fetchAdminProducts } from '@/utils/products'

const MIN_QUERY_LENGTH = 2
const SUGGESTION_LIMIT = 8

/**
 * Server-side product suggestions for an autocomplete.
 * Results always belong to `resultsQuery`; a response for an older query is dropped.
 * @returns {{ results: object[], total: number, loading: boolean, resultsQuery: string, error: unknown }}
 */
export function useProductSuggestions(shopId, query) {
  const debounced = useDebouncedValue(query.trim(), 250)
  const [state, setState] = useState({ query: '', results: [], total: 0, error: null })
  const active = debounced.length >= MIN_QUERY_LENGTH

  useEffect(() => {
    if (!active || !shopId) return undefined
    let cancelled = false

    fetchAdminProducts({ shopId, search: debounced, page: 0, pageSize: SUGGESTION_LIMIT })
      .then(({ products, total }) => {
        if (!cancelled) setState({ query: debounced, results: products, total, error: null })
      })
      .catch((error) => {
        if (!cancelled) setState({ query: debounced, results: [], total: 0, error })
      })

    return () => {
      cancelled = true
    }
  }, [shopId, debounced, active])

  const current = active && state.query === debounced

  return {
    results: current ? state.results : [],
    total: current ? state.total : 0,
    error: current ? state.error : null,
    loading: active && !current,
    resultsQuery: current ? debounced : '',
  }
}
