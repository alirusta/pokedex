import { useCallback, useEffect, useRef, useState } from 'react'
import { fetchMoveDetail, fetchPokemon } from '../services/pokeapi'

/**
 * Lazily loads and caches full PokéAPI data (types, sprite, abilities, learnset)
 * for each unique member slug in the active team.
 */
export function useTeamPokemonData(members) {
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
            versions: p.versions ?? [],
            cries: p.cries ?? null,
            evolutionChainUrl: p.evolutionChainUrl ?? null,
            abilities: p.abilities ?? [],
            stats: p.stats ?? [],
            moves: p.moves ?? [],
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

/**
 * Lazily fetches localized move details for a small list of move entries
 * (equipped moves or the visible page of the Move Picker), backed by pokeapi's moveCache.
 */
export function useMoveDetails(moveRefs) {
  const [details, setDetails] = useState({})
  const key = moveRefs.map((m) => m.slug).join(',')

  useEffect(() => {
    if (!key) return
    let cancelled = false
    const pending = moveRefs.filter((m) => m.slug && !details[m.slug])
    if (!pending.length) return

    Promise.all(
      pending.map((m) =>
        fetchMoveDetail(m.slug, m.url)
          .then((detail) => [m.slug, detail])
          .catch(() => null),
      ),
    ).then((results) => {
      if (cancelled) return
      const updates = {}
      for (const item of results) {
        if (item) updates[item[0]] = item[1]
      }
      if (Object.keys(updates).length) {
        setDetails((prev) => ({ ...prev, ...updates }))
      }
    })

    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  return details
}
