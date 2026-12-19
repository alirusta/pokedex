// Rotom's official cry played subtly on search when sound is enabled
export const ROTOM_CRY_URL =
  'https://raw.githubusercontent.com/PokeAPI/cries/main/cries/pokemon/latest/479.ogg'

let activeAudio = null

// Rotom quickfire guard: a scan within 2.5 s of the previous one is quickfire.
// The 5th quickfire scan starts a cooldown (1 s, then +1 s per burst, max 5 s);
// scans during it stay silent and restart the window. A clean cooldown resets the streak.
const QUICKFIRE_GAP_MS = 2500
const QUICKFIRE_STREAK = 5
export const MAX_COOLDOWN_LEVEL = 5

export function createScanGuard() {
  let lastScanAt = -Infinity
  let streak = 0
  let level = 0
  let cooldownUntil = 0

  function check(now = Date.now()) {
    const gap = now - lastScanAt
    lastScanAt = now
    if (now < cooldownUntil) {
      cooldownUntil = now + level * 1000
      return { play: false, overheated: false }
    }
    if (cooldownUntil) {
      cooldownUntil = 0
      streak = 0
    }
    streak = gap < QUICKFIRE_GAP_MS ? streak + 1 : 1
    if (streak < QUICKFIRE_STREAK) return { play: true, overheated: false }
    level = Math.min(level + 1, MAX_COOLDOWN_LEVEL)
    cooldownUntil = now + level * 1000
    return { play: false, overheated: level === MAX_COOLDOWN_LEVEL }
  }

  // "Okay, I'll chill": clear the cooldown, level and streak so Rotom starts fresh
  function reset() {
    streak = 0
    level = 0
    cooldownUntil = 0
  }

  return { check, reset }
}

export const { check: checkScanSound, reset: resetScanGuard } =
  createScanGuard()

/**
 * Plays the first supported audio URL from the list.
 * Stops any previous sound and silently ignores autoplay or codec errors
 * (e.g. browsers without Ogg Vorbis support) so no uncaught errors leak.
 */
export function playAudioSources(urls, { volume = 0.45 } = {}) {
  const list = urls.filter(Boolean)
  if (list.length === 0 || typeof Audio === 'undefined') return

  if (activeAudio) {
    try {
      activeAudio.pause()
      activeAudio.currentTime = 0
    } catch {
      // Ignore cleanup errors on unready audio elements
    }
    activeAudio = null
  }

  function tryIndex(index) {
    if (index >= list.length) return

    try {
      const audio = new Audio(list[index])
      audio.volume = volume
      activeAudio = audio

      audio.addEventListener(
        'error',
        () => {
          if (activeAudio === audio) {
            tryIndex(index + 1)
          }
        },
        { once: true },
      )

      const promise = audio.play()
      if (promise && typeof promise.catch === 'function') {
        promise.catch(() => {
          if (activeAudio === audio) {
            tryIndex(index + 1)
          }
        })
      }
    } catch {
      tryIndex(index + 1)
    }
  }

  tryIndex(0)
}
