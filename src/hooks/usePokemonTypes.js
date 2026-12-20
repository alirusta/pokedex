import { useEffect, useState } from 'react'
import { fetchPokemon } from '../services/pokeapi'

/**
 * Lazily loads types for team members via the cached fetchPokemon.
 * Returns { [formSlug || slug]: ['fire', 'flying'] }; failed loads just stay missing.
 */
export function usePokemonTypes(members) {
  const [types, setTypes] = useState({})
  const slugs = members.map((m) => m.formSlug || m.slug).join(',')

  useEffect(() => {
    for (const slug of slugs ? slugs.split(',') : []) {
      if (types[slug]) continue
      fetchPokemon(slug)
        .then((p) => setTypes((prev) => ({ ...prev, [slug]: p.types })))
        .catch(() => {})
    }
    // Only refetch when the member list changes, not when types arrive
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slugs])

  return types
}
