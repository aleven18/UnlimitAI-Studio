/**
 * Unit tests for Easing functions.
 *
 * Verifies boundary values, monotonicity, and mathematical invariants.
 */

import { describe, expect, it } from 'vitest'

import {
  clamp,
  easeInOutBack,
  easeInOutCubic,
  easeInOutQuad,
  easeInQuad,
  easeOutBounce,
  easeOutElastic,
  easeOutQuad,
  lerp,
  smootherstep,
  smoothstep
} from '../Easing'

// ─── Boundary helpers ──────────────────────────────────────────────

function expectBoundaries(fn: (t: number) => number, opts: { startsAt?: number; endsAt?: number } = {}): void {
  const { startsAt = 0, endsAt = 1 } = opts
  expect(fn(0)).toBeCloseTo(startsAt, 10)
  expect(fn(1)).toBeCloseTo(endsAt, 10)
}

// ─── easeInQuad ────────────────────────────────────────────────────

describe('easeInQuad', () => {
  it('returns 0 at t=0', () => expect(easeInQuad(0)).toBe(0))
  it('returns 1 at t=1', () => expect(easeInQuad(1)).toBe(1))
  it('is 0.25 at t=0.5', () => expect(easeInQuad(0.5)).toBeCloseTo(0.25, 10))
  it('is monotonically increasing', () => {
    for (let i = 0; i < 100; i++) {
      const t0 = i / 100
      const t1 = (i + 1) / 100
      expect(easeInQuad(t1)).toBeGreaterThanOrEqual(easeInQuad(t0))
    }
  })
})

// ─── easeOutQuad ───────────────────────────────────────────────────

describe('easeOutQuad', () => {
  it('returns 0 at t=0', () => expect(easeOutQuad(0)).toBe(0))
  it('returns 1 at t=1', () => expect(easeOutQuad(1)).toBe(1))
  it('is 0.75 at t=0.5', () => expect(easeOutQuad(0.5)).toBeCloseTo(0.75, 10))
  it('is monotonically increasing', () => {
    for (let i = 0; i < 100; i++) {
      expect(easeOutQuad((i + 1) / 100)).toBeGreaterThanOrEqual(easeOutQuad(i / 100))
    }
  })
})

// ─── easeInOutQuad ─────────────────────────────────────────────────

describe('easeInOutQuad', () => {
  it('has correct boundaries', () => expectBoundaries(easeInOutQuad))
  it('is 0.5 at t=0.5', () => expect(easeInOutQuad(0.5)).toBeCloseTo(0.5, 10))
  it('is monotonically increasing', () => {
    for (let i = 0; i < 100; i++) {
      expect(easeInOutQuad((i + 1) / 100)).toBeGreaterThanOrEqual(easeInOutQuad(i / 100))
    }
  })
})

// ─── easeInOutCubic ────────────────────────────────────────────────

describe('easeInOutCubic', () => {
  it('has correct boundaries', () => expectBoundaries(easeInOutCubic))
  it('is 0.5 at t=0.5', () => expect(easeInOutCubic(0.5)).toBeCloseTo(0.5, 10))
  it('is symmetric around t=0.5', () => {
    for (let i = 0; i <= 50; i++) {
      const t = i / 100
      const mirror = 1 - t
      expect(easeInOutCubic(t) + easeInOutCubic(mirror)).toBeCloseTo(1, 10)
    }
  })
  it('is monotonically increasing', () => {
    for (let i = 0; i < 100; i++) {
      expect(easeInOutCubic((i + 1) / 100)).toBeGreaterThanOrEqual(easeInOutCubic(i / 100))
    }
  })
})

// ─── easeOutElastic ────────────────────────────────────────────────

describe('easeOutElastic', () => {
  it('returns 0 at t=0', () => expect(easeOutElastic(0)).toBe(0))
  it('returns 1 at t=1', () => expect(easeOutElastic(1)).toBe(1))
  it('overshoots above 1 at some point', () => {
    let overshoots = false
    for (let i = 0; i <= 100; i++) {
      if (easeOutElastic(i / 100) > 1) overshoots = true
    }
    expect(overshoots).toBe(true)
  })
  it('settles near 1 at t=0.9', () => {
    expect(easeOutElastic(0.9)).toBeCloseTo(1, 1)
  })
})

// ─── easeInOutBack ─────────────────────────────────────────────────

describe('easeInOutBack', () => {
  it('returns 0 at t=0', () => expect(easeInOutBack(0)).toBeCloseTo(0, 10))
  it('returns 1 at t=1', () => expect(easeInOutBack(1)).toBeCloseTo(1, 10))
  it('is 0.5 at t=0.5', () => expect(easeInOutBack(0.5)).toBeCloseTo(0.5, 10))
  it('dips below 0 in the first half', () => {
    let dips = false
    for (let i = 1; i < 50; i++) {
      if (easeInOutBack(i / 100) < 0) dips = true
    }
    expect(dips).toBe(true)
  })
  it('overshoots above 1 in the second half', () => {
    let overshoots = false
    for (let i = 51; i < 100; i++) {
      if (easeInOutBack(i / 100) > 1) overshoots = true
    }
    expect(overshoots).toBe(true)
  })
})

// ─── easeOutBounce ─────────────────────────────────────────────────

describe('easeOutBounce', () => {
  it('returns 0 at t=0', () => expect(easeOutBounce(0)).toBe(0))
  it('returns 1 at t=1', () => expect(easeOutBounce(1)).toBe(1))
  it('stays within [0, 1]', () => {
    for (let i = 0; i <= 100; i++) {
      const v = easeOutBounce(i / 100)
      expect(v).toBeGreaterThanOrEqual(0)
      expect(v).toBeLessThanOrEqual(1)
    }
  })
  it('has bounces (non-monotonic)', () => {
    let decreased = false
    for (let i = 0; i < 100; i++) {
      if (easeOutBounce((i + 1) / 100) < easeOutBounce(i / 100)) decreased = true
    }
    expect(decreased).toBe(true)
  })
})

// ─── smoothstep ────────────────────────────────────────────────────

describe('smoothstep', () => {
  it('returns 0 when x <= edge0', () => {
    expect(smoothstep(0, 1, -1)).toBe(0)
    expect(smoothstep(0, 1, 0)).toBe(0)
  })
  it('returns 1 when x >= edge1', () => {
    expect(smoothstep(0, 1, 1)).toBe(1)
    expect(smoothstep(0, 1, 2)).toBe(1)
  })
  it('returns 0.5 at midpoint', () => {
    expect(smoothstep(0, 1, 0.5)).toBeCloseTo(0.5, 10)
  })
  it('is clamped to [0, 1]', () => {
    for (let x = -2; x <= 3; x += 0.1) {
      const v = smoothstep(0, 1, x)
      expect(v).toBeGreaterThanOrEqual(0)
      expect(v).toBeLessThanOrEqual(1)
    }
  })
  it('has zero derivative at edges', () => {
    // Derivative of smoothstep at edges should be 0
    // Numerical approximation
    const eps = 1e-6
    const d0 = (smoothstep(0, 1, 0 + eps) - smoothstep(0, 1, 0)) / eps
    expect(Math.abs(d0)).toBeLessThan(0.01)
  })
})

// ─── smootherstep ──────────────────────────────────────────────────

describe('smootherstep', () => {
  it('returns 0 when x <= edge0', () => {
    expect(smootherstep(0, 1, -1)).toBe(0)
    expect(smootherstep(0, 1, 0)).toBe(0)
  })
  it('returns 1 when x >= edge1', () => {
    expect(smootherstep(0, 1, 1)).toBe(1)
    expect(smootherstep(0, 1, 2)).toBe(1)
  })
  it('returns 0.5 at midpoint', () => {
    expect(smootherstep(0, 1, 0.5)).toBeCloseTo(0.5, 10)
  })
  it('is flatter near edges than smoothstep', () => {
    // smootherstep should be closer to 0 near the start
    expect(smootherstep(0, 1, 0.1)).toBeLessThan(smoothstep(0, 1, 0.1))
  })
})

// ─── lerp ──────────────────────────────────────────────────────────

describe('lerp', () => {
  it('returns a at t=0', () => expect(lerp(10, 20, 0)).toBe(10))
  it('returns b at t=1', () => expect(lerp(10, 20, 1)).toBe(20))
  it('returns midpoint at t=0.5', () => expect(lerp(10, 20, 0.5)).toBe(15))
  it('works with negative values', () => expect(lerp(-10, 10, 0.5)).toBe(0))
  it('extrapolates beyond [0,1]', () => {
    expect(lerp(0, 10, 2)).toBe(20)
    expect(lerp(0, 10, -1)).toBe(-10)
  })
})

// ─── clamp ─────────────────────────────────────────────────────────

describe('clamp', () => {
  it('returns value when within range', () => expect(clamp(5, 0, 10)).toBe(5))
  it('clamps to min', () => expect(clamp(-5, 0, 10)).toBe(0))
  it('clamps to max', () => expect(clamp(15, 0, 10)).toBe(10))
  it('returns min when value equals min', () => expect(clamp(0, 0, 10)).toBe(0))
  it('returns max when value equals max', () => expect(clamp(10, 0, 10)).toBe(10))
})

// ─── Precision & edge-case tests ──────────────────────────────────

describe('Easing precision & edge cases', () => {
  // easeOutBounce boundary transition points
  describe('easeOutBounce transition boundaries', () => {
    it('is continuous at 1/2.75', () => {
      const eps = 1e-10
      const boundary = 1 / 2.75
      const below = easeOutBounce(boundary - eps)
      const at = easeOutBounce(boundary)
      const above = easeOutBounce(boundary + eps)
      // No discontinuity
      expect(Math.abs(at - below)).toBeLessThan(0.01)
      expect(Math.abs(above - at)).toBeLessThan(0.01)
    })

    it('is continuous at 2/2.75', () => {
      const eps = 1e-10
      const boundary = 2 / 2.75
      const below = easeOutBounce(boundary - eps)
      const at = easeOutBounce(boundary)
      const above = easeOutBounce(boundary + eps)
      expect(Math.abs(at - below)).toBeLessThan(0.01)
      expect(Math.abs(above - at)).toBeLessThan(0.01)
    })

    it('is continuous at 2.5/2.75', () => {
      const eps = 1e-10
      const boundary = 2.5 / 2.75
      const below = easeOutBounce(boundary - eps)
      const at = easeOutBounce(boundary)
      const above = easeOutBounce(boundary + eps)
      expect(Math.abs(at - below)).toBeLessThan(0.01)
      expect(Math.abs(above - at)).toBeLessThan(0.01)
    })
  })

  // smoothstep / smootherstep with custom edge ranges
  describe('smoothstep with custom ranges', () => {
    it('works with reversed edges (edge0 > edge1)', () => {
      // When edge0 > edge1, the formula (x - edge0)/(edge1 - edge0) reverses direction
      // smoothstep still computes: t = clamp((0.5-1)/(0-1)) = clamp(0.5) = 0.5
      expect(smoothstep(1, 0, 0.5)).toBeCloseTo(0.5, 10)
      // x=1.5: t = clamp((1.5-1)/(0-1)) = clamp(-0.5) = 0
      expect(smoothstep(1, 0, 1.5)).toBe(0)
    })

    it('works with negative edge ranges', () => {
      expect(smoothstep(-2, -1, -1.5)).toBeCloseTo(0.5, 10)
      expect(smoothstep(-2, -1, -2)).toBe(0)
      expect(smoothstep(-2, -1, -1)).toBe(1)
    })
  })

  describe('smootherstep with custom ranges', () => {
    it('works with negative edge ranges', () => {
      expect(smootherstep(-2, -1, -1.5)).toBeCloseTo(0.5, 10)
    })

    it('has zero first derivative at edges (numerical check)', () => {
      const eps = 1e-6
      const d0 = (smootherstep(0, 1, eps) - smootherstep(0, 1, 0)) / eps
      const d1 = (smootherstep(0, 1, 1) - smootherstep(0, 1, 1 - eps)) / eps
      expect(Math.abs(d0)).toBeLessThan(0.01)
      expect(Math.abs(d1)).toBeLessThan(0.01)
    })
  })

  // easeInOutCubic symmetry precision
  describe('easeInOutCubic precision', () => {
    it('returns exactly 0.5 at t=0.5', () => {
      // 4 * 0.5^3 = 0.5 exactly in IEEE754
      expect(easeInOutCubic(0.5)).toBe(0.5)
    })
  })

  // easeInOutQuad midpoint precision
  describe('easeInOutQuad precision', () => {
    it('returns exactly 0.5 at t=0.5', () => {
      // 2 * 0.5^2 = 0.5 exactly in IEEE754
      expect(easeInOutQuad(0.5)).toBe(0.5)
    })
  })

  // lerp edge cases
  describe('lerp precision', () => {
    it('returns exactly a when t=0', () => {
      expect(lerp(3.14, 2.71, 0)).toBe(3.14)
    })

    it('returns exactly b when t=1', () => {
      expect(lerp(3.14, 2.71, 1)).toBe(2.71)
    })

    it('handles equal a and b', () => {
      expect(lerp(5, 5, 0.5)).toBe(5)
      expect(lerp(5, 5, 0)).toBe(5)
      expect(lerp(5, 5, 1)).toBe(5)
    })

    it('handles infinity (lerp with Infinity operands)', () => {
      // lerp(0, Infinity, 0.5) = 0 + Infinity * 0.5 = Infinity
      expect(lerp(0, Infinity, 0.5)).toBe(Infinity)
      // lerp(-Infinity, 0, 0.5) = -Infinity + Infinity * 0.5 = NaN (IEEE754)
      expect(lerp(-Infinity, 0, 0.5)).toBeNaN()
    })
  })

  // easeOutElastic intermediate values are finite
  describe('easeOutElastic robustness', () => {
    it('all intermediate values are finite', () => {
      for (let i = 0; i <= 100; i++) {
        const v = easeOutElastic(i / 100)
        expect(isFinite(v)).toBe(true)
      }
    })
  })

  // easeInOutBack all values are finite
  describe('easeInOutBack robustness', () => {
    it('all intermediate values are finite', () => {
      for (let i = 0; i <= 100; i++) {
        const v = easeInOutBack(i / 100)
        expect(isFinite(v)).toBe(true)
      }
    })
  })
})
