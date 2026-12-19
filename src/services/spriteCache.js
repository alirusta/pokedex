const MAX_CACHE_ENTRIES = 400
const preloadedUrls = new Set()
const loadedUrls = new Set()

function trimSet(set) {
  if (set.size > MAX_CACHE_ENTRIES) {
    set.clear()
  }
}

export function isSpriteLoaded(url) {
  return Boolean(url) && loadedUrls.has(url)
}

export function markSpriteLoaded(url) {
  if (!url) return
  trimSet(loadedUrls)
  loadedUrls.add(url)
}

/**
 * Quietly preloads sibling sprite URLs via Image() so Front/Back & Shiny
 * toggles swap immediately without extra wait.
 */
export function preloadSprites(urls, skipUrl) {
  for (const url of urls) {
    if (!url || url === skipUrl || preloadedUrls.has(url)) continue
    trimSet(preloadedUrls)
    preloadedUrls.add(url)
    const img = new Image()
    img.onload = () => markSpriteLoaded(url)
    img.src = url
  }
}
