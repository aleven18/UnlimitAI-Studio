/**
 * Tests for useAdaptivePerformance hook.
 *
 * Covers FPS adaptive degradation / recovery state machine:
 * - Sustained high FPS → stay high
 * - Sustained medium-low FPS → downgrade to medium
 * - Sustained very-low FPS → downgrade to low
 * - Recovery from degraded states
 * - Cooldown prevents rapid level changes
 * - Step-by-step recovery (no skipping levels)
 *
 * Timing notes:
 * - vi.useFakeTimers() also mocks performance.now() starting at 0
 * - lastLevelChangeRef starts at 0, so the first level change requires
 *   timeSinceLastChange >= cooldown (5s) → first 5 seconds must pass
 * - reportFpsSequence calls vi.advanceTimersByTime(1000) per step
 */

import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import useAdaptivePerformance from '../useAdaptivePerformance'

// ─── Helpers ──────────────────────────────────────────────────────

/** Advance time and report a sequence of FPS values at 1-second intervals */
async function reportFpsSequence(
  _result: { current: ReturnType<typeof useAdaptivePerformance> },
  rerender: (props: { fps: number }) => void,
  fpsValues: number[],
  intervalMs = 1000
) {
  for (const fps of fpsValues) {
    act(() => {
      vi.advanceTimersByTime(intervalMs)
      rerender({ fps })
    })
  }
}

// ─── Tests ─────────────────────────────────────────────────────────

describe('useAdaptivePerformance', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  // ─── Initial State ──────────────────────────────────────────────

  describe('initial state', () => {
    it('returns "high" with default options on mount', () => {
      const { result } = renderHook(({ fps }) => useAdaptivePerformance(fps), {
        initialProps: { fps: 60 }
      })
      expect(result.current).toBe('high')
    })

    it('returns "high" even with low initial FPS (no instant downgrade)', () => {
      const { result } = renderHook(({ fps }) => useAdaptivePerformance(fps), {
        initialProps: { fps: 10 }
      })
      expect(result.current).toBe('high')
    })
  })

  // ─── Sustained High FPS ─────────────────────────────────────────

  describe('sustained high FPS (>=45)', () => {
    it('stays at high when FPS remains above threshold', () => {
      const { result, rerender } = renderHook(({ fps }) => useAdaptivePerformance(fps), {
        initialProps: { fps: 60 }
      })

      // 10 seconds of high FPS
      reportFpsSequence(result, rerender, Array(10).fill(50))

      expect(result.current).toBe('high')
    })
  })

  // ─── Downgrade to Medium ────────────────────────────────────────

  describe('downgrade to medium', () => {
    it('downgrades from high to medium after sustained low FPS', () => {
      const { result, rerender } = renderHook(({ fps }) => useAdaptivePerformance(fps), {
        initialProps: { fps: 60 }
      })

      // Need: downgradeDelay (3s) sustained + cooldown (5s from time 0)
      // At t=6s: lowFpsStartRef set at t=1s → sustained 5s >= 3s, timeSinceLastChange = 6s >= 5s
      reportFpsSequence(result, rerender, Array(6).fill(25))

      expect(result.current).toBe('medium')
    })

    it('does not downgrade before downgradeDelay elapses', () => {
      const { result, rerender } = renderHook(({ fps }) => useAdaptivePerformance(fps), {
        initialProps: { fps: 60 }
      })

      // Only 4 seconds of low FPS: sustained 3s is enough, but cooldown not yet met
      // At t=4s: lowFpsStartRef at t=1s → sustained 3s ✓, but timeSinceLastChange = 4s < 5s ✗
      reportFpsSequence(result, rerender, Array(4).fill(25))

      expect(result.current).toBe('high')
    })
  })

  // ─── Downgrade to Low ───────────────────────────────────────────

  describe('downgrade to low', () => {
    it('downgrades from high to medium, then to low with sustained very low FPS', () => {
      const { result, rerender } = renderHook(({ fps }) => useAdaptivePerformance(fps), {
        initialProps: { fps: 60 }
      })

      // Phase 1: high → medium (6s of FPS 25)
      reportFpsSequence(result, rerender, Array(6).fill(25))
      expect(result.current).toBe('medium')

      // Phase 2: medium → low
      // Need cooldown (5s since last change at t=6s) + veryLowFps delay (5s)
      // At t=12s: veryLowFpsStartRef set at t=7s → sustained 5s ✓, timeSinceLastChange = 6s ✓
      reportFpsSequence(result, rerender, Array(6).fill(15))

      expect(result.current).toBe('low')
    })
  })

  // ─── Recovery ───────────────────────────────────────────────────

  describe('recovery', () => {
    it('recovers from low to medium when FPS rises above lowThreshold', () => {
      const { result, rerender } = renderHook(({ fps }) => useAdaptivePerformance(fps), {
        initialProps: { fps: 60 }
      })

      // Drop to low first
      reportFpsSequence(result, rerender, Array(6).fill(25)) // high → medium
      reportFpsSequence(result, rerender, Array(6).fill(15)) // medium → low
      expect(result.current).toBe('low')

      // Recovery: FPS at 32 (>= lowThreshold=30 but < mediumThreshold=35)
      // Need: recoveryDelay (5s) + cooldown (5s since last change)
      // Last change at ~t=12s, need 10 more seconds for recovery
      reportFpsSequence(result, rerender, Array(11).fill(32))
      expect(result.current).toBe('medium')
    })

    it('recovers step-by-step with partial FPS (low → medium → high)', () => {
      const { result, rerender } = renderHook(({ fps }) => useAdaptivePerformance(fps), {
        initialProps: { fps: 60 }
      })

      // Drop to low
      reportFpsSequence(result, rerender, Array(6).fill(25)) // high → medium (t=6s)
      reportFpsSequence(result, rerender, Array(6).fill(15)) // medium → low (t=12s)
      expect(result.current).toBe('low')

      // Partial recovery at FPS 40 (>= mediumThreshold=35, < highThreshold=45)
      // From low: step-by-step → medium first
      // low → medium at t=18s (5s recovery + 5s cooldown from last change at t=12s)
      reportFpsSequence(result, rerender, Array(8).fill(40)) // t=20s → medium
      expect(result.current).toBe('medium')

      // Continue at partial FPS: medium → high
      // medium → high at t=23s (5s cooldown from last change at t=18s)
      reportFpsSequence(result, rerender, Array(6).fill(40)) // t=26s → high
      expect(result.current).toBe('high')
    })

    it('recovers directly from low to high when FPS >= 45 (full recovery)', () => {
      const { result, rerender } = renderHook(({ fps }) => useAdaptivePerformance(fps), {
        initialProps: { fps: 60 }
      })

      // Drop to low
      reportFpsSequence(result, rerender, Array(6).fill(25)) // high → medium
      reportFpsSequence(result, rerender, Array(6).fill(15)) // medium → low
      expect(result.current).toBe('low')

      // Full recovery at FPS 50 (>= highThreshold=45) → jumps directly to high
      reportFpsSequence(result, rerender, Array(11).fill(50))
      expect(result.current).toBe('high')
    })

    it('recovers directly to high from medium when FPS >= 45', () => {
      const { result, rerender } = renderHook(({ fps }) => useAdaptivePerformance(fps), {
        initialProps: { fps: 60 }
      })

      // Drop to medium
      reportFpsSequence(result, rerender, Array(6).fill(25))
      expect(result.current).toBe('medium')

      // Full recovery at FPS 50 (>= highThreshold=45)
      reportFpsSequence(result, rerender, Array(11).fill(50))
      expect(result.current).toBe('high')
    })

    it('recovers from medium to high with partial recovery (FPS >= 35)', () => {
      const { result, rerender } = renderHook(({ fps }) => useAdaptivePerformance(fps), {
        initialProps: { fps: 60 }
      })

      // Drop to medium
      reportFpsSequence(result, rerender, Array(6).fill(25))
      expect(result.current).toBe('medium')

      // Partial recovery at FPS 40 (>= mediumThreshold=35, < highThreshold=45)
      reportFpsSequence(result, rerender, Array(11).fill(40))
      expect(result.current).toBe('high')
    })
  })

  // ─── Cooldown ───────────────────────────────────────────────────

  describe('cooldown', () => {
    it('does not downgrade again during cooldown period', () => {
      const { result, rerender } = renderHook(({ fps }) => useAdaptivePerformance(fps), {
        initialProps: { fps: 60 }
      })

      // Drop to medium
      reportFpsSequence(result, rerender, Array(6).fill(25))
      expect(result.current).toBe('medium')

      // Try to drop further within cooldown (4s < 5s cooldown)
      reportFpsSequence(result, rerender, Array(4).fill(15))
      expect(result.current).toBe('medium')
    })
  })

  // ─── Custom Options ─────────────────────────────────────────────

  describe('custom options', () => {
    it('uses custom thresholds', () => {
      const { result, rerender } = renderHook(
        ({ fps }) =>
          useAdaptivePerformance(fps, {
            highThreshold: 55,
            mediumThreshold: 40,
            lowThreshold: 30,
            veryLowThreshold: 15
          }),
        { initialProps: { fps: 60 } }
      )

      // FPS 28: < mediumThreshold(40) but >= lowThreshold(30)
      // This is "minimal recovery" zone, but from high there's nothing to recover to
      // Actually FPS 28 < lowThreshold(30)? No — 28 < 30 = true
      // So FPS 28 is in downgrade territory (< lowThreshold)
      // Need downgradeDelay (3s default) + cooldown (5s default)
      reportFpsSequence(result, rerender, Array(6).fill(28))
      expect(result.current).toBe('medium')
    })

    it('uses custom delays', () => {
      const { result, rerender } = renderHook(
        ({ fps }) =>
          useAdaptivePerformance(fps, {
            downgradeDelay: 1000, // 1s instead of default 3s
            downgradeCooldown: 2000 // 2s instead of default 5s
          }),
        { initialProps: { fps: 60 } }
      )

      // With downgradeCooldown=2000, after 3s: timeSinceLastChange=3s >= 2s ✓
      // With downgradeDelay=1000, lowFpsStartRef at 1s: sustained=2s >= 1s ✓
      reportFpsSequence(result, rerender, Array(3).fill(25))
      expect(result.current).toBe('medium')
    })
  })

  // ─── Edge Cases ─────────────────────────────────────────────────

  describe('edge cases', () => {
    it('handles FPS exactly at lowThreshold (30) — not downgrade territory', () => {
      const { result, rerender } = renderHook(({ fps }) => useAdaptivePerformance(fps), {
        initialProps: { fps: 60 }
      })

      // FPS exactly at lowThreshold (30): in the >= lowThreshold branch (minimal recovery)
      // From high, there's nothing to recover to, so stays high
      reportFpsSequence(result, rerender, Array(6).fill(30))
      expect(result.current).toBe('high')
    })

    it('handles FPS at exactly veryLowThreshold (20) — still downgrade territory but not very-low', () => {
      const { result, rerender } = renderHook(({ fps }) => useAdaptivePerformance(fps), {
        initialProps: { fps: 60 }
      })

      // FPS 20: < lowThreshold(30) → downgrade territory, but >= veryLowThreshold(20) → no very-low tracking
      // So it can only downgrade high → medium (not directly to low)
      reportFpsSequence(result, rerender, Array(6).fill(20))
      expect(result.current).toBe('medium')
    })

    it('handles FPS bouncing between zones without premature changes', () => {
      const { result, rerender } = renderHook(({ fps }) => useAdaptivePerformance(fps), {
        initialProps: { fps: 60 }
      })

      // Alternate between good and bad FPS — should not downgrade if not sustained
      for (let i = 0; i < 6; i++) {
        act(() => {
          vi.advanceTimersByTime(1000)
          rerender({ fps: i % 2 === 0 ? 50 : 25 })
        })
      }
      // Bouncing: recoveryStartRef and lowFpsStartRef keep getting reset
      expect(result.current).toBe('high')
    })

    it('FPS 0 does not cause errors and triggers downgrade', () => {
      const { result, rerender } = renderHook(({ fps }) => useAdaptivePerformance(fps), {
        initialProps: { fps: 0 }
      })
      expect(result.current).toBe('high')

      // FPS 0: < veryLowThreshold(20), so both lowFps and veryLowFps tracking active
      // After 6s: downgrade to medium first
      reportFpsSequence(result, rerender, Array(6).fill(0))
      expect(result.current).toBe('medium')
    })
  })
})
