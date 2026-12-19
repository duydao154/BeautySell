import { useCallback, useEffect, useRef, useState } from 'react'

// Loads page 0 whenever `fetchPage` changes (new search / filter), and appends
// later pages on loadMore(). Responses from superseded requests are dropped.
export function usePagedProducts(fetchPage, { enabled = true, onError } = {}) {
  const [items, setItems] = useState([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(0)
  const [loading, setLoading] = useState(enabled)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState(null)
  const requestId = useRef(0)
  const onErrorRef = useRef(onError)

  useEffect(() => {
    onErrorRef.current = onError
  })

  useEffect(() => {
    if (!enabled) return
    const id = ++requestId.current

    async function loadFirstPage() {
      setLoading(true)
      setError(null)

      try {
        const { products, total: count } = await fetchPage(0)
        if (id !== requestId.current) return
        setItems(products)
        setTotal(count)
        setPage(0)
      } catch (queryError) {
        if (id !== requestId.current) return
        setItems([])
        setTotal(0)
        setError(onErrorRef.current ? onErrorRef.current(queryError) : queryError)
      } finally {
        if (id === requestId.current) setLoading(false)
      }
    }

    loadFirstPage()
  }, [fetchPage, enabled])

  const loadMore = useCallback(async () => {
    const id = requestId.current
    const nextPage = page + 1
    setLoadingMore(true)

    try {
      const { products, total: count } = await fetchPage(nextPage)
      if (id !== requestId.current) return
      setItems((current) => {
        const seen = new Set(current.map((item) => item.id))
        return [...current, ...products.filter((item) => !seen.has(item.id))]
      })
      setTotal(count)
      setPage(nextPage)
    } catch (queryError) {
      if (id === requestId.current) {
        setError(onErrorRef.current ? onErrorRef.current(queryError) : queryError)
      }
    } finally {
      if (id === requestId.current) setLoadingMore(false)
    }
  }, [fetchPage, page])

  const removeItem = useCallback((itemId) => {
    setItems((current) => current.filter((item) => item.id !== itemId))
    setTotal((current) => Math.max(0, current - 1))
  }, [])

  return {
    items,
    total,
    loading,
    loadingMore,
    error,
    setError,
    hasMore: items.length < total,
    loadMore,
    removeItem,
  }
}
