import { useEffect } from 'react'

// Subtle specular sheen + opposite-side drop shadow on the red Rotom bezel.
// Desktop follows the cursor; touch devices get a finger-tracked spot plus a gentle ambient sweep (CSS).
export function useBezelLight(ref) {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const finePointer = window.matchMedia(
      '(hover: hover) and (pointer: fine)',
    ).matches
    const shell = ref.current
    if (!finePointer) shell?.setAttribute('data-touch-sheen', '')

    let rafId = null
    let lastX = 0
    let lastY = 0
    // Touch: only track while a finger is down
    const activePointers = new Set()

    function applyLight() {
      rafId = null
      const el = ref.current
      if (!el) return
      const rect = el.getBoundingClientRect()
      if (rect.width === 0 || rect.height === 0) return

      const x = lastX - rect.left
      const y = lastY - rect.top
      const nx = Math.max(
        -1,
        Math.min(1, (x - rect.width / 2) / (rect.width / 2)),
      )
      const ny = Math.max(
        -1,
        Math.min(1, (y - rect.height / 2) / (rect.height / 2)),
      )
      const sx = (-nx * 7).toFixed(1)
      const sy = (20 - ny * 7).toFixed(1)

      el.style.setProperty('--light-x', `${Math.round(x)}px`)
      el.style.setProperty('--light-y', `${Math.round(y)}px`)
      el.style.setProperty('--light-alpha', '1')
      el.style.setProperty('--shadow-x', `${sx}px`)
      el.style.setProperty('--shadow-y', `${sy}px`)
    }

    function scheduleLight() {
      if (rafId === null) {
        rafId = requestAnimationFrame(applyLight)
      }
    }

    function handleMove(event) {
      if (!finePointer) {
        if (event.pointerType === 'mouse') return
        if (!activePointers.has(event.pointerId)) return
      }
      lastX = event.clientX
      lastY = event.clientY
      scheduleLight()
    }

    function handleDown(event) {
      if (event.pointerType === 'mouse') return
      activePointers.add(event.pointerId)
      lastX = event.clientX
      lastY = event.clientY
      scheduleLight()
    }

    function handleReset() {
      if (rafId !== null) {
        cancelAnimationFrame(rafId)
        rafId = null
      }
      const el = ref.current
      if (!el) return
      el.style.setProperty('--light-alpha', '0')
      el.style.setProperty('--shadow-x', '0px')
      el.style.setProperty('--shadow-y', '20px')
    }

    // Finger lifted or the gesture turned into a scroll: fade the spot back out
    function handleUp(event) {
      activePointers.delete(event.pointerId)
      if (activePointers.size === 0) handleReset()
    }

    document.addEventListener('pointermove', handleMove, { passive: true })
    if (finePointer) {
      document.documentElement.addEventListener('pointerleave', handleReset)
    } else {
      document.addEventListener('pointerdown', handleDown, { passive: true })
      document.addEventListener('pointerup', handleUp, { passive: true })
      document.addEventListener('pointercancel', handleUp, { passive: true })
    }
    window.addEventListener('blur', handleReset)
    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId)
      document.removeEventListener('pointermove', handleMove)
      document.documentElement.removeEventListener('pointerleave', handleReset)
      document.removeEventListener('pointerdown', handleDown)
      document.removeEventListener('pointerup', handleUp)
      document.removeEventListener('pointercancel', handleUp)
      window.removeEventListener('blur', handleReset)
      shell?.removeAttribute('data-touch-sheen')
    }
  }, [ref])
}
