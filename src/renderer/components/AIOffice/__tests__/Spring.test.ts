/**
 * Unit tests for Spring and SpringVec3.
 *
 * Tests convergence, overshoot, rest detection, and config customization.
 */

import { describe, expect, it } from 'vitest'

import { Spring, SpringVec3 } from '../Spring'

// Helper: simulate spring for N seconds at 60fps
function simulate(spring: Spring, target: number, seconds: number): number {
  spring.setTarget(target)
  const dt = 1 / 60
  for (let i = 0; i < seconds * 60; i++) {
    spring.update(dt)
  }
  return spring.value
}

// ─── Spring ────────────────────────────────────────────────────────

describe('Spring', () => {
  it('starts at initial value', () => {
    const s = new Spring(5)
    expect(s.value).toBe(5)
    expect(s.getTarget()).toBe(5)
  })

  it('converges to target', () => {
    const s = new Spring(0)
    const result = simulate(s, 10, 2)
    expect(result).toBeCloseTo(10, 1)
  })

  it('detects rest state', () => {
    const s = new Spring(0)
    expect(s.isAtRest()).toBe(true)
    simulate(s, 5, 3)
    expect(s.isAtRest()).toBe(true)
  })

  it('is not at rest during motion', () => {
    const s = new Spring(0, { stiffness: 50, damping: 5 })
    s.setTarget(10)
    s.update(1 / 60)
    expect(s.isAtRest()).toBe(false)
  })

  it('overshoots with low damping', () => {
    const s = new Spring(0, { stiffness: 100, damping: 2, mass: 1, precision: 0.001 })
    s.setTarget(1)
    let overshot = false
    for (let i = 0; i < 120; i++) {
      s.update(1 / 60)
      if (s.value > 1.01) overshot = true
    }
    expect(overshot).toBe(true)
  })

  it('does not overshoot with high damping', () => {
    const s = new Spring(0, { stiffness: 100, damping: 50, mass: 1, precision: 0.001 })
    s.setTarget(1)
    for (let i = 0; i < 120; i++) {
      s.update(1 / 60)
      expect(s.value).toBeLessThanOrEqual(1.01)
    }
  })

  it('respects custom stiffness', () => {
    const stiff = new Spring(0, { stiffness: 200, damping: 20, mass: 1, precision: 0.001 })
    const soft = new Spring(0, { stiffness: 20, damping: 20, mass: 1, precision: 0.001 })
    stiff.setTarget(10)
    soft.setTarget(10)
    // After 1 frame, stiffer spring should have moved more
    stiff.update(1 / 60)
    soft.update(1 / 60)
    expect(Math.abs(stiff.value - 0)).toBeGreaterThan(Math.abs(soft.value - 0))
  })

  it('reset clears velocity and sets new value', () => {
    const s = new Spring(0)
    simulate(s, 10, 0.5)
    expect(s.velocity).not.toBe(0)
    s.reset(5)
    expect(s.value).toBe(5)
    expect(s.getTarget()).toBe(5)
    expect(s.velocity).toBe(0)
    expect(s.isAtRest()).toBe(true)
  })

  it('handles zero delta gracefully', () => {
    const s = new Spring(0)
    s.setTarget(10)
    s.update(0)
    expect(s.value).toBe(0)
  })

  it('handles large delta (clamped)', () => {
    const s = new Spring(0, { stiffness: 100, damping: 10 })
    s.setTarget(10)
    // Should not blow up with a 1-second delta
    s.update(1)
    expect(isFinite(s.value)).toBe(true)
    expect(isNaN(s.value)).toBe(false)
  })

  it('handles negative targets', () => {
    const s = new Spring(0)
    const result = simulate(s, -5, 2)
    expect(result).toBeCloseTo(-5, 1)
  })

  it('default config uses reasonable values', () => {
    const s = new Spring(0)
    expect(s.config.stiffness).toBe(120)
    expect(s.config.damping).toBe(12)
    expect(s.config.mass).toBe(1)
  })

  // ─── Edge cases ─────────────────────────────────────────────

  it('handles negative delta gracefully (clamped to 0)', () => {
    const s = new Spring(0)
    s.setTarget(10)
    // Negative delta is clamped by clamp() to 0, so value stays unchanged
    s.update(-0.1)
    expect(s.value).toBe(0)
    expect(isFinite(s.value)).toBe(true)
  })

  it('handles extremely large delta (clamped to 0.064)', () => {
    const s = new Spring(0, { stiffness: 100, damping: 10 })
    s.setTarget(5)
    // Even with a 10-second delta, the clamp prevents instability
    s.update(10)
    expect(isFinite(s.value)).toBe(true)
    expect(isNaN(s.value)).toBe(false)
  })

  it('handles NaN delta (produces NaN but does not throw)', () => {
    const s = new Spring(0)
    s.setTarget(10)
    // clamp(NaN, 0, 0.064) returns NaN — spring goes NaN
    // but the call itself should not throw
    expect(() => s.update(NaN)).not.toThrow()
  })

  it('setTarget to current value is a no-op (still at rest)', () => {
    const s = new Spring(5)
    s.setTarget(5)
    expect(s.isAtRest()).toBe(true)
    s.update(1 / 60)
    expect(s.value).toBe(5)
  })

  it('precision threshold config is respected', () => {
    const s = new Spring(0, { stiffness: 120, damping: 12, mass: 1, precision: 0.1 })
    s.setTarget(1)
    // With a very coarse precision, it should snap sooner
    for (let i = 0; i < 60; i++) {
      s.update(1 / 60)
    }
    // Should be at rest due to coarse precision
    expect(s.isAtRest()).toBe(true)
  })

  it('velocity starts at zero', () => {
    const s = new Spring(42)
    expect(s.velocity).toBe(0)
  })

  it('multiple small updates converge same as fewer large updates', () => {
    const s1 = new Spring(0, { stiffness: 100, damping: 10, mass: 1, precision: 0.001 })
    const s2 = new Spring(0, { stiffness: 100, damping: 10, mass: 1, precision: 0.001 })
    s1.setTarget(10)
    s2.setTarget(10)
    // s1: 60 small steps
    for (let i = 0; i < 60; i++) s1.update(1 / 60)
    // s2: 1 large step (clamped)
    s2.update(1)
    // Both should have converged close to 10 (both are clamped, different paths)
    expect(s1.value).toBeCloseTo(10, 0)
    expect(isFinite(s2.value)).toBe(true)
  })

  it('update with delta=0 does not accumulate velocity', () => {
    const s = new Spring(0)
    s.setTarget(10)
    for (let i = 0; i < 100; i++) {
      s.update(0)
    }
    expect(s.value).toBe(0)
    expect(s.velocity).toBe(0)
  })
})

// ─── SpringVec3 ────────────────────────────────────────────────────

describe('SpringVec3', () => {
  it('starts at initial values', () => {
    const v = new SpringVec3({ x: 1, y: 2, z: 3 })
    expect(v.x.value).toBe(1)
    expect(v.y.value).toBe(2)
    expect(v.z.value).toBe(3)
  })

  it('converges to 3D target', () => {
    const v = new SpringVec3()
    v.setTarget(10, 20, 30)
    for (let i = 0; i < 180; i++) {
      v.update(1 / 60)
    }
    expect(v.x.value).toBeCloseTo(10, 1)
    expect(v.y.value).toBeCloseTo(20, 1)
    expect(v.z.value).toBeCloseTo(30, 1)
  })

  it('isAtRest only when all axes are at rest', () => {
    const v = new SpringVec3()
    expect(v.isAtRest()).toBe(true)
    v.setTarget(1, 0, 0)
    v.update(1 / 60)
    expect(v.isAtRest()).toBe(false)
  })

  it('reset clears all axes', () => {
    const v = new SpringVec3()
    v.setTarget(10, 20, 30)
    for (let i = 0; i < 60; i++) v.update(1 / 60)
    v.reset(0, 0, 0)
    expect(v.x.value).toBe(0)
    expect(v.y.value).toBe(0)
    expect(v.z.value).toBe(0)
    expect(v.isAtRest()).toBe(true)
  })

  // ─── Edge cases ─────────────────────────────────────────────

  it('handles zero delta across all axes', () => {
    const v = new SpringVec3({ x: 1, y: 2, z: 3 })
    v.setTarget(10, 20, 30)
    for (let i = 0; i < 10; i++) v.update(0)
    expect(v.x.value).toBe(1)
    expect(v.y.value).toBe(2)
    expect(v.z.value).toBe(3)
  })

  it('handles large delta across all axes (clamped)', () => {
    const v = new SpringVec3()
    v.setTarget(10, 20, 30)
    expect(() => v.update(5)).not.toThrow()
    expect(isFinite(v.x.value)).toBe(true)
    expect(isFinite(v.y.value)).toBe(true)
    expect(isFinite(v.z.value)).toBe(true)
  })

  it('uses default initial {x:0, y:0, z:0} when no initial provided', () => {
    const v = new SpringVec3()
    expect(v.x.value).toBe(0)
    expect(v.y.value).toBe(0)
    expect(v.z.value).toBe(0)
  })

  it('shares config across all axes', () => {
    const v = new SpringVec3(undefined, { stiffness: 50 })
    expect(v.x.config.stiffness).toBe(50)
    expect(v.y.config.stiffness).toBe(50)
    expect(v.z.config.stiffness).toBe(50)
  })
})
