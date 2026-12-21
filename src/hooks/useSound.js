import { useCallback, useEffect, useState } from 'react'
import {
  playAudioSources,
  ROTOM_CRY_URL,
  checkScanSound,
  resetScanGuard,
} from '../services/sound'

const MUTE_STORAGE_KEY = 'grand-pokedex-muted'

function readInitialMuted() {
  try {
    return window.localStorage.getItem(MUTE_STORAGE_KEY) === 'true'
  } catch {
    return false
  }
}

/**
 * Manages global sound mute state (persisted in localStorage)
 * and provides safe helpers for Rotom search audio and Pokémon cries.
 */
export function useSound() {
  const [isMuted, setIsMuted] = useState(readInitialMuted)

  useEffect(() => {
    try {
      window.localStorage.setItem(MUTE_STORAGE_KEY, String(isMuted))
    } catch {
      // Ignore storage errors in restricted contexts
    }
  }, [isMuted])

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => !prev)
  }, [])

  const playRotomSearch = useCallback(() => {
    // Count every trigger (even muted) so quickfire detection stays consistent.
    // Returns true when Rotom hits the 5 s cap and should show its overheat modal.
    const { play, overheated } = checkScanSound()
    if (play && !isMuted) playAudioSources([ROTOM_CRY_URL], { volume: 0.28 })
    return overheated
  }, [isMuted])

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
    playRotomSearch,
    playCry,
    resetRotomCooldown: resetScanGuard,
  }
}
