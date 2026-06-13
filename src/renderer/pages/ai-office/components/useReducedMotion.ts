import { useSyncExternalStore } from 'react'

const reducedMotionQuery = typeof window !== 'undefined' ? '(prefers-reduced-motion: reduce)' : ''

function subscribeToReducedMotion(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {}
  const mql = window.matchMedia(reducedMotionQuery)
  mql.addEventListener('change', callback)
  return () => mql.removeEventListener('change', callback)
}

function getReducedMotionSnapshot(): boolean {
  if (typeof window === 'undefined') return false
  return window.matchMedia(reducedMotionQuery).matches
}

function getReducedMotionServerSnapshot(): boolean {
  return false
}

/** Reactive hook for prefers-reduced-motion (SSR-safe, no useState) */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(subscribeToReducedMotion, getReducedMotionSnapshot, getReducedMotionServerSnapshot)
}
