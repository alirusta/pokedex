// Keeps the page behind a modal <dialog> from scrolling while the dialog is open.
// CSS alone (overflow: hidden / overscroll-behavior) does not stop touch drags on
// iOS Safari, so the body is pinned with position: fixed and put back afterwards.

let locked = false
let savedY = 0
let savedStyles = null

// Pins the page at its current scroll position (runs only for the first open dialog)
function lock() {
  if (locked) return
  locked = true
  const body = document.body
  const html = document.documentElement
  savedY = window.scrollY
  // Width of a classic desktop scrollbar, so hiding it does not shift the layout
  const gap = window.innerWidth - html.clientWidth
  savedStyles = {
    body: body.getAttribute('style'),
    htmlOverflow: html.style.overflow,
  }
  body.style.position = 'fixed'
  body.style.top = `-${savedY}px`
  body.style.left = '0'
  body.style.right = '0'
  body.style.width = '100%'
  body.style.overflow = 'hidden'
  if (gap > 0) {
    const padding = parseFloat(getComputedStyle(body).paddingRight) || 0
    body.style.paddingRight = `${padding + gap}px`
  }
  html.style.overflow = 'hidden'
}

// Puts the original inline styles back and jumps to the saved scroll position
function unlock() {
  if (!locked) return
  locked = false
  const body = document.body
  if (savedStyles.body === null) body.removeAttribute('style')
  else body.setAttribute('style', savedStyles.body)
  document.documentElement.style.overflow = savedStyles.htmlOverflow
  // 'instant' overrides any smooth scroll-behavior so the page never animates back
  window.scrollTo({ top: savedY, left: window.scrollX, behavior: 'instant' })
}

// Locks while at least one <dialog open> exists, unlocks when none are left
export function syncDialogScrollLock() {
  if (document.querySelector('dialog[open]')) lock()
  else unlock()
}

// Watches every <dialog> for open/close and for removal from the page, then syncs
export function initDialogScrollLock() {
  const observer = new MutationObserver(syncDialogScrollLock)
  observer.observe(document.documentElement, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ['open'],
  })
  syncDialogScrollLock()
}
