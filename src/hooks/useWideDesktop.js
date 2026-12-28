import { useEffect, useState } from 'react'

const WIDE_DESKTOP_QUERY = '(min-width: 1024px)'

// True on wide desktop viewports, where the filter grids show more columns per page
export function useWideDesktop() {
  const [isWide, setIsWide] = useState(
    () =>
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia(WIDE_DESKTOP_QUERY).matches,
  )
  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      typeof window.matchMedia !== 'function'
    ) {
      return
    }
    const mq = window.matchMedia(WIDE_DESKTOP_QUERY)
    const onChange = (e) => setIsWide(e.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])
  return isWide
}
