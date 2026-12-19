// Rotom's official cry played subtly on search when sound is enabled
export const ROTOM_CRY_URL =
  'https://raw.githubusercontent.com/PokeAPI/cries/main/cries/pokemon/latest/479.ogg'

let activeAudio = null

// Rotom anti-spam: a trigger within 2.5 s of the last one mutes the scan cry
// until 5 s pass with no Search/Random at all.
const SPAM_GAP_MS = 2500
const QUIET_MS = 5000
let lastScanAt = -Infinity
let scanSuppressed = false

export function shouldPlayScanSound(now = Date.now()) {
  const gap = now - lastScanAt
  lastScanAt = now
  if (scanSuppressed && gap >= QUIET_MS) scanSuppressed = false
  else if (gap < SPAM_GAP_MS) scanSuppressed = true
  return !scanSuppressed
}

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
