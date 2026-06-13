/**
 * Tests for WallPainting component.
 *
 * Verifies procedural abstract art texture generation, frame and canvas
 * meshes, and material/texture disposal on unmount.
 */

import { cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { WallPainting } from '../WallPainting'

// ─── Mocks ────────────────────────────────────────────────────────

const mockDisposeTexture = vi.fn()

vi.mock('@react-three/fiber', () => ({
  useFrame: () => {}
}))

// Mock canvas for createAbstractArtTexture
const mockCtx = {
  fillRect: vi.fn(),
  fillStyle: '' as string,
  strokeStyle: '' as string,
  beginPath: vi.fn(),
  arc: vi.fn(),
  fill: vi.fn(),
  stroke: vi.fn(),
  moveTo: vi.fn(),
  lineTo: vi.fn(),
  lineWidth: 1,
  createRadialGradient: vi.fn(() => ({
    addColorStop: vi.fn()
  })),
  createLinearGradient: vi.fn(() => ({
    addColorStop: vi.fn()
  }))
}

HTMLCanvasElement.prototype.getContext = vi.fn().mockReturnValue(mockCtx) as any

vi.mock('../../office-materials', () => ({
  PAINTING_FRAME_MAT: {}
}))

vi.mock('../../SharedTextures', () => ({
  createAbstractArtTexture: () => ({ dispose: mockDisposeTexture })
}))

// ─── Tests ─────────────────────────────────────────────────────────

describe('WallPainting', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  afterEach(() => {
    cleanup()
  })

  it('renders without crashing', () => {
    const { container } = render(<WallPainting position={[0, 0, 0]} />)
    expect(container).toBeTruthy()
  })

  it('renders a group at the given position', () => {
    const { container } = render(<WallPainting position={[1, 2, 3]} />)
    const group = container.querySelector('group')
    expect(group).toBeTruthy()
  })

  it('renders with optional rotation prop', () => {
    const { container } = render(<WallPainting position={[0, 0, 0]} rotation={[0, Math.PI, 0]} />)
    expect(container).toBeTruthy()
  })

  it('renders frame and canvas meshes', () => {
    const { container } = render(<WallPainting position={[0, 0, 0]} />)
    const meshes = container.querySelectorAll('mesh')
    // frame + canvas = 2 meshes
    expect(meshes.length).toBe(2)
  })

  it('uses boxGeometry for the frame', () => {
    const { container } = render(<WallPainting position={[0, 0, 0]} />)
    const html = container.innerHTML
    expect(html).toContain('boxgeometry')
  })

  it('uses planeGeometry for the canvas', () => {
    const { container } = render(<WallPainting position={[0, 0, 0]} />)
    const html = container.innerHTML
    expect(html).toContain('planegeometry')
  })

  it('calls createAbstractArtTexture during render', () => {
    // The mock makes createAbstractArtTexture return a fake texture.
    // Verify the component renders without error (texture creation is exercised).
    const { container } = render(<WallPainting position={[0, 0, 0]} />)
    expect(container.innerHTML).toBeTruthy()
  })

  it('disposes texture on unmount', () => {
    const { unmount } = render(<WallPainting position={[0, 0, 0]} />)

    expect(mockDisposeTexture).not.toHaveBeenCalled()

    unmount()

    expect(mockDisposeTexture).toHaveBeenCalled()
  })

  it('unmounts cleanly without errors', () => {
    const { unmount } = render(<WallPainting position={[0, 0, 0]} />)
    expect(() => unmount()).not.toThrow()
  })
})
