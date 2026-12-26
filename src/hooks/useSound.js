import { useCallback, useEffect, useState } from 'react'
import { playAudioSources } from '../services/sound'
import { STORAGE_KEYS, readStorage } from '../services/storageKeys'

function readInitialMuted() {
  return readStorage(STORAGE_KEYS.muted) === 'true'
}

/**
 * Manages global sound mute state (persisted in localStorage)
 * and a safe helper for playing Pokémon cries.
 */
export function useSound() {
  const [isMuted, setIsMuted] = useState(readInitialMuted)

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.muted, String(isMuted))
    } catch {
      // Ignore storage errors in restricted contexts
    }
  }, [isMuted])

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => !prev)
  }, [])

  const playCry = useCallback(
    (cries, prefer = 'latest') => {
      if (isMuted || !cries) return
      const urls =
        prefer === 'legacy'
          ? [cries.legacy, cries.latest]
          : [cries.latest, cries.legacy]
      playAudioSources(urls, { volume: 0.45 })
    },
    [isMuted],
  )

  return {
    isMuted,
    toggleMute,
    playCry,
  }
}
