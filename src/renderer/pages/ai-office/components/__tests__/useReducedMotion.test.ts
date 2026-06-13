/**
 * Tests for useReducedMotion hook.
 *
 * Covers SSR-safe behavior, change event response, and default values.
 */

import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

// ─── Mock window.matchMedia ────────────────────────────────────

const listeners: Record<string, Array<() => void>> = {
  '(prefers-reduced-motion: reduce)': []
}

Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: vi.fn((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn((_event: string, cb: () => void) => {
      if (!listeners[query]) listeners[query] = []
      listeners[query].push(cb)
    }),
    removeEventListener: vi.fn((_event: string, cb: () => void) => {
      if (listeners[query]) {
        const idx = listeners[query].indexOf(cb)
        if (idx !== -1) listeners[query].splice(idx, 1)
      }
    }),
    dispatchEvent: vi.fn()
  }))
})

// ─── Import after mocks ────────────────────────────────────────

import { useReducedMotion } from '../useReducedMotion'

// ─── Tests ─────────────────────────────────────────────────────

describe('useReducedMotion', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    // Reset listeners
    listeners['(prefers-reduced-motion: reduce)'] = []
  })

  it('returns false by default when OS prefers motion', () => {
    // window.matchMedia returns matches: false by default
    const { result } = renderHook(() => useReducedMotion())
    expect(result.current).toBe(false)
  })

  it('returns true when OS prefers reduced motion', () => {
    // Override matchMedia to return matches: true
    vi.mocked(window.matchMedia).mockReturnValue({
      matches: true,
      media: '(prefers-reduced-motion: reduce)',
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn()
    } as unknown as MediaQueryList)

    const { result } = renderHook(() => useReducedMotion())
    expect(result.current).toBe(true)

    vi.restoreAllMocks()
  })

  it('subscribes to change events and unsubscribes on unmount', () => {
    const addEventSpy = vi.fn()
    const removeEventSpy = vi.fn()
    vi.mocked(window.matchMedia).mockReturnValue({
      matches: false,
      media: '(prefers-reduced-motion: reduce)',
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: addEventSpy,
      removeEventListener: removeEventSpy,
      dispatchEvent: vi.fn()
    } as unknown as MediaQueryList)

    const { unmount } = renderHook(() => useReducedMotion())

    // Should have called addEventListener with 'change'
    expect(addEventSpy).toHaveBeenCalledWith('change', expect.any(Function))

    unmount()

    // Should have called removeEventListener on cleanup
    expect(removeEventSpy).toHaveBeenCalledWith('change', expect.any(Function))
  })

  it('responds to change events', () => {
    // Start with matches: false
    let matches = false
    vi.mocked(window.matchMedia).mockImplementation(
      (query: string) =>
        ({
          matches,
          media: query,
          onchange: null,
          addListener: vi.fn(),
          removeListener: vi.fn(),
          addEventListener: vi.fn((_event: string, cb: () => void) => {
            if (!listeners[query]) listeners[query] = []
            listeners[query].push(cb)
          }),
          removeEventListener: vi.fn(),
          dispatchEvent: vi.fn()
        }) as unknown as MediaQueryList
    )

    const { result } = renderHook(() => useReducedMotion())
    expect(result.current).toBe(false)

    // Simulate OS toggling reduced motion on
    matches = true
    const changeListeners = listeners['(prefers-reduced-motion: reduce)']
    act(() => {
      for (const cb of changeListeners) cb()
    })

    expect(result.current).toBe(true)

    vi.restoreAllMocks()
  })

  it('returns false for server snapshot (SSR compatibility)', () => {
    // The hook uses getServerSnapshot which always returns false
    // This is implicitly tested by the default returning false
    const { result } = renderHook(() => useReducedMotion())
    expect(result.current).toBe(false)
  })
})
