import './vite-compat.mjs'
import { describe, test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'

// Tiny fake page: just enough DOM for the scroll-lock helper to run in Node
function makeStyle() {
  const props = new Map()
  return new Proxy(
    {},
    {
      get: (_, key) => props.get(key) ?? '',
      set: (_, key, value) => {
        props.set(key, value)
        return true
      },
    },
  )
}

function makeElement() {
  const attrs = new Map()
  return {
    style: makeStyle(),
    clientWidth: 1440,
    getAttribute: (k) => (attrs.has(k) ? attrs.get(k) : null),
    setAttribute: (k, v) => attrs.set(k, v),
    removeAttribute: (k) => attrs.delete(k),
  }
}

const page = {
  body: makeElement(),
  html: makeElement(),
  openDialogs: 0,
  scrollY: 0,
  scrollCalls: [],
}

globalThis.document = {
  body: page.body,
  documentElement: page.html,
  querySelector: (sel) =>
    sel === 'dialog[open]' && page.openDialogs > 0 ? {} : null,
}
globalThis.window = {
  innerWidth: 1440,
  scrollX: 0,
  get scrollY() {
    return page.scrollY
  },
  scrollTo: (opts) => page.scrollCalls.push(opts),
}
globalThis.getComputedStyle = () => ({ paddingRight: '0px' })
let notify = null
globalThis.MutationObserver = class {
  constructor(cb) {
    notify = cb
  }
  observe() {}
}

const { initDialogScrollLock } =
  await import('../src/utils/dialogScrollLock.js')
initDialogScrollLock()

// Simulates opening/closing/removing dialogs, then lets the observer react
function setOpenDialogs(n) {
  page.openDialogs = n
  notify()
}

beforeEach(() => {
  setOpenDialogs(0)
  page.body.removeAttribute('style')
  page.html.style.overflow = ''
  page.scrollY = 0
  page.scrollCalls = []
})

describe('dialog scroll lock', () => {
  test('locks body at the saved scroll position and restores it on close', () => {
    page.scrollY = 420
    setOpenDialogs(1)
    assert.equal(page.body.style.position, 'fixed')
    assert.equal(page.body.style.top, '-420px')
    assert.equal(page.body.style.overflow, 'hidden')
    assert.equal(page.html.style.overflow, 'hidden')

    setOpenDialogs(0)
    assert.equal(page.body.getAttribute('style'), null)
    assert.equal(page.html.style.overflow, '')
    assert.deepEqual(page.scrollCalls, [
      { top: 420, left: 0, behavior: 'instant' },
    ])
  })

  test('stacked dialogs keep the first saved scroll position', () => {
    page.scrollY = 300
    setOpenDialogs(1)
    // With the body pinned the window reports scroll 0
    page.scrollY = 0
    setOpenDialogs(2)
    assert.equal(page.body.style.top, '-300px')

    setOpenDialogs(1)
    assert.equal(page.body.style.position, 'fixed')
    assert.equal(page.scrollCalls.length, 0)

    setOpenDialogs(0)
    assert.equal(page.body.getAttribute('style'), null)
    assert.equal(page.scrollCalls[0].top, 300)
  })

  test('removing an open dialog from the page releases the lock', () => {
    page.scrollY = 150
    setOpenDialogs(1)
    assert.equal(page.body.style.position, 'fixed')
    // Unmounted while still open: no dialog[open] remains
    setOpenDialogs(0)
    assert.equal(page.body.getAttribute('style'), null)
    assert.equal(page.scrollCalls[0].top, 150)
  })

  test('keeps existing inline body styles after unlocking', () => {
    page.body.setAttribute('style', 'color: red;')
    setOpenDialogs(1)
    setOpenDialogs(0)
    assert.equal(page.body.getAttribute('style'), 'color: red;')
  })
})
