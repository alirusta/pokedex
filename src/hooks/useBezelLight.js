import { useEffect } from 'react'

// Subtle cursor specular sheen + opposite-side drop shadow on red Rotom bezels
export function useBezelLight(ref) {
  useEffect(() => {
    if (
      !window.matchMedia('(hover: hover) and (pointer: fine)').matches ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return
    }

    let rafId = null
    let lastX = 0
    let lastY = 0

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

    function handleMove(event) {
      lastX = event.clientX
      lastY = event.clientY
      if (rafId === null) {
        rafId = requestAnimationFrame(applyLight)
      }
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

    document.addEventListener('pointermove', handleMove, { passive: true })
    document.documentElement.addEventListener('pointerleave', handleReset)
    window.addEventListener('blur', handleReset)
    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId)
      document.removeEventListener('pointermove', handleMove)
      document.documentElement.removeEventListener('pointerleave', handleReset)
      window.removeEventListener('blur', handleReset)
    }
  }, [ref])
}
