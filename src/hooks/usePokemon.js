import { useCallback, useEffect, useRef, useState } from 'react'
import { fetchPokemon, PokeApiError } from '../services/pokeapi'

/**
 * Handles Pokémon search state, special-form switching, in-flight request
 * cancellation, and opening/closing the Pokédex display bay.
 */
export function usePokemon() {
  const [pokemon, setPokemon] = useState(null)
  const [isOpen, setIsOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [isFormLoading, setIsFormLoading] = useState(false)
  const [errorCode, setErrorCode] = useState(null)
  const [searchNonce, setSearchNonce] = useState(0)
  const abortRef = useRef(null)

  useEffect(() => {
    return () => abortRef.current?.abort()
  }, [])

  const search = useCallback(async (rawQuery) => {
    // Cancel any previous request so rapid searches never race
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller

    setErrorCode(null)
    setIsLoading(true)
    setIsFormLoading(false)

    try {
      const result = await fetchPokemon(rawQuery, { signal: controller.signal })
      setPokemon(result)
      setSearchNonce((n) => n + 1)
      setIsOpen(true)
    } catch (err) {
      if (err.name === 'AbortError') return
      setErrorCode(err instanceof PokeApiError ? err.code : 'NETWORK_ERROR')
    } finally {
      if (abortRef.current === controller) {
        setIsLoading(false)
      }
    }
  }, [])

  // Switch between varieties on the open card (cached in pokeapi.js for instant repeat clicks)
  const selectForm = useCallback(async (varietySlug) => {
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller

    setErrorCode(null)
    setIsFormLoading(true)

    try {
      const result = await fetchPokemon(varietySlug, {
        signal: controller.signal,
      })
      setPokemon(result)
    } catch (err) {
      if (err.name === 'AbortError') return
      setErrorCode(err instanceof PokeApiError ? err.code : 'NETWORK_ERROR')
    } finally {
      if (abortRef.current === controller) {
        setIsFormLoading(false)
      }
    }
  }, [])

  const close = useCallback(() => {
    abortRef.current?.abort()
    // Keep pokemon rendered while the bay smoothly folds shut (inert while closed)
    setIsOpen(false)
    setErrorCode(null)
    setIsLoading(false)
    setIsFormLoading(false)
  }, [])

  return {
    pokemon,
    isOpen,
    isLoading,
    isFormLoading,
    errorCode,
    searchNonce,
    search,
    selectForm,
    close,
  }
}
