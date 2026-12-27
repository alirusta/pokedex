import { useCallback, useEffect, useRef, useState } from 'react'
import { PokeApiError } from '../services/pokeapi'
import {
  LOCAL_ITEM_CATALOG,
  buildItemCatalog,
  fetchItemDetail,
  fetchItemList,
  loadItemCatalog,
  resolveItemSlug,
} from '../services/itemdex'

/**
 * Itemdex state for the Items mode: active item, loading and error,
 * in-flight request cancellation, and the lazily loaded full item list.
 */
export function useItemdex() {
  const [item, setItem] = useState(null)
  const [isItemOpen, setIsItemOpen] = useState(false)
  const [isItemLoading, setIsItemLoading] = useState(false)
  const [itemError, setItemError] = useState(null)
  const [catalog, setCatalog] = useState(LOCAL_ITEM_CATALOG)
  const abortRef = useRef(null)
  const listRequested = useRef(false)

  useEffect(() => () => abortRef.current?.abort(), [])

  const remoteSlugsRef = useRef([])

  // Load the lazy 8-category catalog and the remote PokéAPI slug list once
  const loadItemList = useCallback(() => {
    loadItemCatalog()
      .then(() => setCatalog(buildItemCatalog(remoteSlugsRef.current)))
      .catch(() => {})
    if (listRequested.current) return
    listRequested.current = true
    fetchItemList().then((slugs) => {
      if (slugs.length) {
        remoteSlugsRef.current = slugs
        setCatalog(buildItemCatalog(slugs))
      } else {
        listRequested.current = false
      }
    })
  }, [])

  // Loads an item by slug or typed name (any language)
  const searchItem = useCallback(
    async (rawQuery, knownSlug = null) => {
      const slug = knownSlug || resolveItemSlug(rawQuery, catalog)
      abortRef.current?.abort()
      if (!slug) {
        setItemError('EMPTY_QUERY')
        return
      }
      const controller = new AbortController()
      abortRef.current = controller
      setItemError(null)
      setIsItemLoading(true)
      try {
        const result = await fetchItemDetail(slug, {
          signal: controller.signal,
        })
        // Ignore stale responses if a newer request started meanwhile
        if (abortRef.current !== controller) return
        setItem(result)
        setIsItemOpen(true)
      } catch (err) {
        if (err.name === 'AbortError') return
        setItemError(err instanceof PokeApiError ? err.code : 'NETWORK_ERROR')
      } finally {
        if (abortRef.current === controller) setIsItemLoading(false)
      }
    },
    [catalog],
  )

  // Closes the item screen but keeps the item rendered while the bay folds shut
  const closeItem = useCallback(() => {
    abortRef.current?.abort()
    setIsItemOpen(false)
    setItemError(null)
    setIsItemLoading(false)
  }, [])

  return {
    item,
    isItemOpen,
    isItemLoading,
    itemError,
    catalog,
    loadItemList,
    searchItem,
    closeItem,
  }
}
