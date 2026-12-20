import { useCallback, useEffect, useRef, useState } from 'react'
import { fetchPokemon } from '../services/pokeapi'

/**
 * Lazily loads types + form sprite for team members via the cached fetchPokemon.
 * Returns { bySlug: { [slug]: { status: 'ok', types, sprite } | { status: 'error' } }, retry }.
 */
export function usePokemonTypes(members) {
  const [bySlug, setBySlug] = useState({})
  const mountedRef = useRef(true)
  const inFlightRef = useRef(new Set())

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  const loadSlug = useCallback((slug) => {
    if (!slug || inFlightRef.current.has(slug)) return
    inFlightRef.current.add(slug)
    fetchPokemon(slug)
      .then((p) => {
        if (!mountedRef.current) return
        setBySlug((prev) => ({
          ...prev,
          [slug]: {
            status: 'ok',
            types: p.types,
            sprite: p.sprites?.front || p.sprites?.artwork || null,
          },
        }))
      })
      .catch(() => {
        if (!mountedRef.current) return
        setBySlug((prev) => ({ ...prev, [slug]: { status: 'error' } }))
      })
      .finally(() => {
        inFlightRef.current.delete(slug)
      })
  }, [])

  const slugKey = [...new Set(members.map((m) => m.formSlug || m.slug))].join(
    ',',
  )

  useEffect(() => {
    for (const slug of slugKey ? slugKey.split(',') : []) {
      if (bySlug[slug]) continue
      loadSlug(slug)
    }
    // Only trigger when the set of member slugs changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slugKey, loadSlug])

  const retry = useCallback(
    (slug) => {
      setBySlug((prev) => {
        const next = { ...prev }
        delete next[slug]
        return next
      })
      loadSlug(slug)
    },
    [loadSlug],
  )

  return { bySlug, retry }
}
