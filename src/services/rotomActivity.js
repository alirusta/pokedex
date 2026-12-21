import { useSyncExternalStore } from 'react'

// Tiny shared "Rotom is working" store: an in-flight PokéAPI fetch counter
// that every Rotom lens reads without prop drilling
let inFlight = 0
const listeners = new Set()

function notify() {
  listeners.forEach((listener) => listener())
}

function subscribe(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function trackedFetch(...args) {
  inFlight += 1
  notify()
  return fetch(...args).finally(() => {
    inFlight -= 1
    notify()
  })
}

export function useRotomBusy() {
  return useSyncExternalStore(
    subscribe,
    () => inFlight > 0,
    () => false,
  )
}

// One-shot "Rotom scanned" glow, fired even when the result comes from cache
const pulseListeners = new Set()

export function triggerRotomPulse() {
  pulseListeners.forEach((listener) => listener())
}

export function onRotomPulse(listener) {
  pulseListeners.add(listener)
  return () => pulseListeners.delete(listener)
}
