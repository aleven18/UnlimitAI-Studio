/**
 * Unit tests for SharedTextures — createSkyEnvMap and createAbstractArtTexture.
 *
 * Mocks HTMLCanvasElement.prototype.getContext so all canvas drawing
 * works in jsdom without a real browser.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { acquireSharedEnvMap, createAbstractArtTexture, createSkyEnvMap } from '../SharedTextures'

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

// ─── createSkyEnvMap ──────────────────────────────────────────────

describe('createSkyEnvMap', () => {
  it('returns a CanvasTexture instance', () => {
    const tex = createSkyEnvMap()
    // THREE.CanvasTexture extends THREE.Texture — check constructor name
    expect(tex.constructor.name).toBe('CanvasTexture')
  })

  it('creates a canvas with default 128x128 size', () => {
    const tex = createSkyEnvMap()
    const canvas = tex.image as HTMLCanvasElement
    expect(canvas.width).toBe(128)
    expect(canvas.height).toBe(128)
  })

  it('respects custom size parameter', () => {
    const tex = createSkyEnvMap(256)
    const canvas = tex.image as HTMLCanvasElement
    expect(canvas.width).toBe(256)
    expect(canvas.height).toBe(256)
  })

  it('sets mapping to EquirectangularReflectionMapping', () => {
    const tex = createSkyEnvMap()
    // THREE.EquirectangularReflectionMapping === 303
    expect(tex.mapping).toBe(303)
  })

  it('different sizes produce different canvas objects', () => {
    const tex1 = createSkyEnvMap(64)
    const tex2 = createSkyEnvMap(128)
    expect(tex1.image).not.toBe(tex2.image)
  })
})

// ─── acquireSharedEnvMap ──────────────────────────────────────────

describe('acquireSharedEnvMap', () => {
  // Reset module-level shared state between tests
  afterEach(() => {
    // Fully drain any outstanding refs
    try {
      while (true) {
        const h = acquireSharedEnvMap()
        h.release()
        // If acquireSharedEnvMap created a new texture, the ref was 0 before → now 1 → release → 0
        // We just need one release cycle; repeated acquire+release is safe because
        // after full release the next acquire creates fresh state.
        break
      }
    } catch {
      // ignore
    }
  })

  it('returns a handle with texture and release function', () => {
    const handle = acquireSharedEnvMap()
    expect(handle.texture).toBeDefined()
    expect(typeof handle.release).toBe('function')
    handle.release()
  })

  it('returns the same texture object for multiple acquires before release', () => {
    const h1 = acquireSharedEnvMap()
    const h2 = acquireSharedEnvMap()
    const h3 = acquireSharedEnvMap()

    expect(h1.texture).toBe(h2.texture)
    expect(h2.texture).toBe(h3.texture)

    h1.release()
    h2.release()
    h3.release()
  })

  it('does not dispose texture until all refs are released', () => {
    const h1 = acquireSharedEnvMap()
    const h2 = acquireSharedEnvMap()
    const tex = h1.texture

    // Dispose spy
    const disposeSpy = vi.spyOn(tex, 'dispose')

    h1.release()
    expect(disposeSpy).not.toHaveBeenCalled()

    h2.release()
    expect(disposeSpy).toHaveBeenCalled()
  })

  it('creates a new texture after full release', () => {
    const h1 = acquireSharedEnvMap()
    const tex1 = h1.texture
    h1.release()

    const h2 = acquireSharedEnvMap()
    const tex2 = h2.texture
    h2.release()

    // After full release, a new texture should be created
    expect(tex1).not.toBe(tex2)
  })

  it('double release is a no-op (idempotent)', () => {
    const h = acquireSharedEnvMap()
    h.release()
    // Second release should not throw or decrement below zero
    expect(() => h.release()).not.toThrow()
  })

  it('texture has correct mapping (EquirectangularReflectionMapping)', () => {
    const h = acquireSharedEnvMap()
    // THREE.EquirectangularReflectionMapping === 303
    expect(h.texture.mapping).toBe(303)
    h.release()
  })
})

// ─── createAbstractArtTexture ─────────────────────────────────────

describe('createAbstractArtTexture', () => {
  it('returns a CanvasTexture instance', () => {
    const tex = createAbstractArtTexture()
    expect(tex.constructor.name).toBe('CanvasTexture')
  })

  it('creates a canvas with default 512x384 size', () => {
    const tex = createAbstractArtTexture()
    const canvas = tex.image
    expect(canvas.width).toBe(512)
    expect(canvas.height).toBe(384)
  })

  it('respects custom width/height parameters', () => {
    const tex = createAbstractArtTexture(256, 192)
    const canvas = tex.image
    expect(canvas.width).toBe(256)
    expect(canvas.height).toBe(192)
  })

  it('sets colorSpace to SRGBColorSpace', () => {
    const tex = createAbstractArtTexture()
    // THREE.SRGBColorSpace === 'srgb'
    expect(tex.colorSpace).toBe('srgb')
  })

  it('is deterministic: same parameters call identical draw commands', () => {
    const calls1: string[] = []
    const calls2: string[] = []

    // Capture draw call sequence by wrapping ctx methods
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
    createAbstractArtTexture(100, 80)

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
    createAbstractArtTexture(100, 80)

    expect(calls1).toEqual(calls2)
  })

  it('restores globalAlpha to 1 before returning', () => {
    createAbstractArtTexture()
    expect(mockCtx.globalAlpha).toBe(1)
  })

  it('different sizes produce different canvas objects', () => {
    const tex1 = createAbstractArtTexture(100, 100)
    const tex2 = createAbstractArtTexture(200, 200)
    expect(tex1.image).not.toBe(tex2.image)
  })
})
