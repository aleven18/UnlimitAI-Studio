/**
 * Unit tests for mulberry32 seeded PRNG.
 *
 * Tests determinism, output range, seed isolation,
 * and statistical properties.
 */

import { describe, expect, it } from 'vitest'

import { mulberry32 } from '../DeterministicRandom'

describe('mulberry32', () => {
  it('returns a function', () => {
    const rng = mulberry32(0)
    expect(typeof rng).toBe('function')
  })

  it('produces values in [0, 1)', () => {
    const rng = mulberry32(12345)
    for (let i = 0; i < 1000; i++) {
      const v = rng()
      expect(v).toBeGreaterThanOrEqual(0)
      expect(v).toBeLessThan(1)
    }
  })

  it('is deterministic: same seed produces same sequence', () => {
    const rng1 = mulberry32(42)
    const rng2 = mulberry32(42)
    for (let i = 0; i < 100; i++) {
      expect(rng1()).toBe(rng2())
    }
  })

  it('different seeds produce different sequences', () => {
    const rng1 = mulberry32(1)
    const rng2 = mulberry32(2)
    let sameCount = 0
    for (let i = 0; i < 100; i++) {
      if (rng1() === rng2()) sameCount++
    }
    // Extremely unlikely for 100 values to match across different seeds
    expect(sameCount).toBeLessThan(5)
  })

  it('seed=0 produces valid output', () => {
    const rng = mulberry32(0)
    const v = rng()
    expect(typeof v).toBe('number')
    expect(isFinite(v)).toBe(true)
    expect(v).toBeGreaterThanOrEqual(0)
    expect(v).toBeLessThan(1)
  })

  it('negative seed produces valid output', () => {
    const rng = mulberry32(-42)
    const v = rng()
    expect(typeof v).toBe('number')
    expect(isFinite(v)).toBe(true)
    expect(v).toBeGreaterThanOrEqual(0)
    expect(v).toBeLessThan(1)
  })

  it('large seed produces valid output', () => {
    const rng = mulberry32(0xffffffff)
    const v = rng()
    expect(typeof v).toBe('number')
    expect(isFinite(v)).toBe(true)
    expect(v).toBeGreaterThanOrEqual(0)
    expect(v).toBeLessThan(1)
  })

  it('produces uniformly distributed values (mean check)', () => {
    const rng = mulberry32(777)
    const N = 10000
    let sum = 0
    for (let i = 0; i < N; i++) {
      sum += rng()
    }
    const mean = sum / N
    // Uniform [0,1) has expected mean 0.5; allow ±0.02
    expect(mean).toBeGreaterThan(0.48)
    expect(mean).toBeLessThan(0.52)
  })

  it('does not produce the same value twice in a row', () => {
    const rng = mulberry32(42)
    let prev = rng()
    for (let i = 0; i < 100; i++) {
      const next = rng()
      // Very unlikely for a PRNG to repeat consecutively
      expect(next).not.toBe(prev)
      prev = next
    }
  })

  it('each call advances the internal state', () => {
    const rng = mulberry32(99)
    const a = rng()
    const b = rng()
    const c = rng()
    // Three successive calls should not all return the same value
    const allSame = a === b && b === c
    expect(allSame).toBe(false)
  })
})
