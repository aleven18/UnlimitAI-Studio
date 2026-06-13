/**
 * Unit tests for procedural texture generators — createWoodTexture,
 * createWoodFloorTexture, createWallNormalMap.
 *
 * Follows the same canvas mock pattern as SharedTextures.test.ts.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { createWallNormalMap, createWoodFloorTexture, createWoodTexture } from '../textures'

// ─── Canvas mock ──────────────────────────────────────────────────

let mockCtx: Record<string, any>

beforeEach(() => {
  mockCtx = {
    fillRect: vi.fn(),
    fillStyle: '',
    strokeStyle: '',
    beginPath: vi.fn(),
    arc: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    lineWidth: 1,
    globalAlpha: 1,
    createLinearGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
    createRadialGradient: vi.fn(() => ({ addColorStop: vi.fn() }))
  }
  HTMLCanvasElement.prototype.getContext = vi.fn().mockReturnValue(mockCtx) as any
})

afterEach(() => {
  vi.restoreAllMocks()
})

// ─── createWoodTexture ────────────────────────────────────────────

describe('createWoodTexture', () => {
  it('returns a CanvasTexture instance', () => {
    const tex = createWoodTexture()
    expect(tex.constructor.name).toBe('CanvasTexture')
  })

  it('creates a canvas with default 512x512 size', () => {
    const tex = createWoodTexture()
    const canvas = tex.image
    expect(canvas.width).toBe(512)
    expect(canvas.height).toBe(512)
  })

  it('respects custom width/height parameters', () => {
    const tex = createWoodTexture(256, 128)
    const canvas = tex.image
    expect(canvas.width).toBe(256)
    expect(canvas.height).toBe(128)
  })

  it('sets wrapS and wrapT to RepeatWrapping', () => {
    const tex = createWoodTexture()
    // THREE.RepeatWrapping === 1000
    expect(tex.wrapS).toBe(1000)
    expect(tex.wrapT).toBe(1000)
  })

  it('sets repeat to (2, 2)', () => {
    const tex = createWoodTexture()
    expect(tex.repeat.x).toBe(2)
    expect(tex.repeat.y).toBe(2)
  })

  it('draws base wood fill (fillRect called)', () => {
    createWoodTexture()
    expect(mockCtx.fillRect).toHaveBeenCalledWith(0, 0, 512, 512)
  })

  it('draws wood grain lines (stroke called)', () => {
    createWoodTexture()
    // 60 grain lines
    expect(mockCtx.stroke).toHaveBeenCalled()
  })

  it('draws knots via createRadialGradient (3 knots)', () => {
    createWoodTexture()
    expect(mockCtx.createRadialGradient).toHaveBeenCalledTimes(3)
  })

  it('is deterministic: same seed produces identical draw calls', () => {
    const calls1: string[] = []
    const calls2: string[] = []

    const captureCalls = (ctx: Record<string, any>, calls: string[]) => {
      for (const key of ['fillRect', 'fill', 'stroke', 'arc', 'beginPath', 'moveTo', 'lineTo']) {
        const orig = ctx[key]
        ctx[key] = vi.fn((...args: any[]) => {
          calls.push(`${key}(${args.map((a: any) => (typeof a === 'number' ? a.toFixed(2) : String(a))).join(',')})`)
          return orig(...args)
        })
      }
    }

    captureCalls(mockCtx, calls1)
    createWoodTexture(100, 100)

    // Reset mock context for second call
    mockCtx = {
      fillRect: vi.fn(),
      fillStyle: '',
      strokeStyle: '',
      beginPath: vi.fn(),
      arc: vi.fn(),
      fill: vi.fn(),
      stroke: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      lineWidth: 1,
      globalAlpha: 1,
      createLinearGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
      createRadialGradient: vi.fn(() => ({ addColorStop: vi.fn() }))
    }
    HTMLCanvasElement.prototype.getContext = vi.fn().mockReturnValue(mockCtx) as any

    captureCalls(mockCtx, calls2)
    createWoodTexture(100, 100)

    expect(calls1).toEqual(calls2)
  })

  it('different sizes produce different canvas objects', () => {
    const tex1 = createWoodTexture(100, 100)
    const tex2 = createWoodTexture(200, 200)
    expect(tex1.image).not.toBe(tex2.image)
  })
})

// ─── createWoodFloorTexture ───────────────────────────────────────

describe('createWoodFloorTexture', () => {
  it('returns a CanvasTexture instance', () => {
    const tex = createWoodFloorTexture()
    expect(tex.constructor.name).toBe('CanvasTexture')
  })

  it('creates a canvas with default 512x512 size', () => {
    const tex = createWoodFloorTexture()
    const canvas = tex.image
    expect(canvas.width).toBe(512)
    expect(canvas.height).toBe(512)
  })

  it('respects custom width/height parameters', () => {
    const tex = createWoodFloorTexture(256, 128)
    const canvas = tex.image
    expect(canvas.width).toBe(256)
    expect(canvas.height).toBe(128)
  })

  it('sets wrapS and wrapT to RepeatWrapping', () => {
    const tex = createWoodFloorTexture()
    // THREE.RepeatWrapping === 1000
    expect(tex.wrapS).toBe(1000)
    expect(tex.wrapT).toBe(1000)
  })

  it('sets repeat to (3, 3)', () => {
    const tex = createWoodFloorTexture()
    expect(tex.repeat.x).toBe(3)
    expect(tex.repeat.y).toBe(3)
  })

  it('draws base floor fill (fillRect called)', () => {
    createWoodFloorTexture()
    expect(mockCtx.fillRect).toHaveBeenCalledWith(0, 0, 512, 512)
  })

  it('draws plank separator lines (stroke called for 6 rows)', () => {
    createWoodFloorTexture()
    // 6 plank separator strokes + 6*15 = 90 grain strokes = 96 stroke calls
    expect(mockCtx.stroke).toHaveBeenCalled()
    expect(mockCtx.stroke.mock.calls.length).toBeGreaterThanOrEqual(6)
  })

  it('draws grain lines per plank (lineTo called)', () => {
    createWoodFloorTexture()
    expect(mockCtx.lineTo).toHaveBeenCalled()
  })

  it('is deterministic: same parameters produce identical draw calls', () => {
    const calls1: string[] = []
    const calls2: string[] = []

    const captureCalls = (ctx: Record<string, any>, calls: string[]) => {
      for (const key of ['fillRect', 'fill', 'stroke', 'arc', 'beginPath', 'moveTo', 'lineTo']) {
        const orig = ctx[key]
        ctx[key] = vi.fn((...args: any[]) => {
          calls.push(`${key}(${args.map((a: any) => (typeof a === 'number' ? a.toFixed(2) : String(a))).join(',')})`)
          return orig(...args)
        })
      }
    }

    captureCalls(mockCtx, calls1)
    createWoodFloorTexture(100, 100)

    mockCtx = {
      fillRect: vi.fn(),
      fillStyle: '',
      strokeStyle: '',
      beginPath: vi.fn(),
      arc: vi.fn(),
      fill: vi.fn(),
      stroke: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      lineWidth: 1,
      globalAlpha: 1,
      createLinearGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
      createRadialGradient: vi.fn(() => ({ addColorStop: vi.fn() }))
    }
    HTMLCanvasElement.prototype.getContext = vi.fn().mockReturnValue(mockCtx) as any

    captureCalls(mockCtx, calls2)
    createWoodFloorTexture(100, 100)

    expect(calls1).toEqual(calls2)
  })
})

// ─── createWallNormalMap ──────────────────────────────────────────

describe('createWallNormalMap', () => {
  it('returns a CanvasTexture instance', () => {
    const tex = createWallNormalMap()
    expect(tex.constructor.name).toBe('CanvasTexture')
  })

  it('creates a canvas with default 256x256 size', () => {
    const tex = createWallNormalMap()
    const canvas = tex.image
    expect(canvas.width).toBe(256)
    expect(canvas.height).toBe(256)
  })

  it('respects custom width/height parameters', () => {
    const tex = createWallNormalMap(128, 64)
    const canvas = tex.image
    expect(canvas.width).toBe(128)
    expect(canvas.height).toBe(64)
  })

  it('sets wrapS and wrapT to RepeatWrapping', () => {
    const tex = createWallNormalMap()
    expect(tex.wrapS).toBe(1000)
    expect(tex.wrapT).toBe(1000)
  })

  it('fills canvas with neutral normal base color', () => {
    createWallNormalMap()
    // First fillRect is the neutral normal fill (#8080ff)
    expect(mockCtx.fillRect).toHaveBeenCalledWith(0, 0, 256, 256)
  })

  it('sets fillStyle to neutral normal color before base fill', () => {
    // Capture fillStyle at the moment fillRect is first called
    let capturedFillStyle = ''
    const origFillRect = mockCtx.fillRect
    mockCtx.fillRect = vi.fn((...args: any[]) => {
      if (!capturedFillStyle) capturedFillStyle = mockCtx.fillStyle
      return origFillRect(...args)
    })
    createWallNormalMap()
    // The first fillStyle set should be the neutral normal color
    expect(capturedFillStyle).toBe('#8080ff')
  })

  it('draws 400 bump points (arc + fill calls)', () => {
    createWallNormalMap()
    // 400 bump points use arc + fill
    expect(mockCtx.arc).toHaveBeenCalledTimes(400)
    expect(mockCtx.fill).toHaveBeenCalledTimes(400)
  })

  it('bump points use beginPath for each point', () => {
    createWallNormalMap()
    // 400 beginPath calls for 400 bump points
    expect(mockCtx.beginPath).toHaveBeenCalledTimes(400)
  })

  it('is deterministic: same parameters produce identical draw calls', () => {
    const calls1: string[] = []
    const calls2: string[] = []

    const captureCalls = (ctx: Record<string, any>, calls: string[]) => {
      for (const key of ['fillRect', 'fill', 'stroke', 'arc', 'beginPath', 'moveTo', 'lineTo']) {
        const orig = ctx[key]
        ctx[key] = vi.fn((...args: any[]) => {
          calls.push(`${key}(${args.map((a: any) => (typeof a === 'number' ? a.toFixed(2) : String(a))).join(',')})`)
          return orig(...args)
        })
      }
    }

    captureCalls(mockCtx, calls1)
    createWallNormalMap(100, 100)

    mockCtx = {
      fillRect: vi.fn(),
      fillStyle: '',
      strokeStyle: '',
      beginPath: vi.fn(),
      arc: vi.fn(),
      fill: vi.fn(),
      stroke: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      lineWidth: 1,
      globalAlpha: 1,
      createLinearGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
      createRadialGradient: vi.fn(() => ({ addColorStop: vi.fn() }))
    }
    HTMLCanvasElement.prototype.getContext = vi.fn().mockReturnValue(mockCtx) as any

    captureCalls(mockCtx, calls2)
    createWallNormalMap(100, 100)

    expect(calls1).toEqual(calls2)
  })

  it('different sizes produce different canvas objects', () => {
    const tex1 = createWallNormalMap(100, 100)
    const tex2 = createWallNormalMap(200, 200)
    expect(tex1.image).not.toBe(tex2.image)
  })
})
