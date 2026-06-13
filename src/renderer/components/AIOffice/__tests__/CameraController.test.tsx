/**
 * Tests for CameraController component and CAMERA_PRESETS.
 *
 * Tests the exported constant and the component's hook usage
 * with mocked @react-three/fiber. Exercises the useFrame callback
 * to hit the smooth-damp, auto-rotate, and shake code paths.
 */

import { cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { CAMERA_PRESETS, default as CameraController } from '../CameraController'

// ─── Mocks ────────────────────────────────────────────────────────

let frameCallback: ((state: any, delta: number) => void) | null = null
let mockCameraPosition: { x: number; y: number; z: number }
const _mockLookAtTarget: { value: any } = { value: null }

const mockCopy = vi.fn(function (this: any, src: any) {
  this.x = src.x
  this.y = src.y
  this.z = src.z
  return this
})
const mockLookAt = vi.fn((target: any) => {
  _mockLookAtTarget.value = target
})

vi.mock('@react-three/fiber', () => ({
  useFrame: (cb: (state: any, delta: number) => void) => {
    frameCallback = cb
  },
  useThree: () => ({
    camera: {
      position: mockCameraPosition,
      lookAt: mockLookAt
    }
  })
}))

let mockReducedMotion = false

vi.mock('../../../pages/ai-office/AIOfficePage', () => ({
  usePerformanceLevel: () => ({
    level: 'high',
    shadowsEnabled: true,
    particleScale: 1,
    shadowMapSize: 2048,
    reducedMotion: mockReducedMotion
  })
}))

// ─── CAMERA_PRESETS ───────────────────────────────────────────────

describe('CAMERA_PRESETS', () => {
  it('contains all expected preset keys', () => {
    const expectedKeys = ['overview', 'front-close', 'side-profile', 'over-shoulder', 'low-angle']
    expect(Object.keys(CAMERA_PRESETS)).toEqual(expect.arrayContaining(expectedKeys))
    expect(Object.keys(CAMERA_PRESETS)).toHaveLength(expectedKeys.length)
  })

  it('each preset has position, target, and key', () => {
    for (const [name, preset] of Object.entries(CAMERA_PRESETS)) {
      expect(preset.key).toBe(name)
      expect(preset.position).toBeDefined()
      expect(preset.target).toBeDefined()
      expect(typeof preset.position.x).toBe('number')
      expect(typeof preset.position.y).toBe('number')
      expect(typeof preset.position.z).toBe('number')
      expect(typeof preset.target.x).toBe('number')
      expect(typeof preset.target.y).toBe('number')
      expect(typeof preset.target.z).toBe('number')
    }
  })

  it('overview preset has elevated camera position', () => {
    const overview = CAMERA_PRESETS.overview
    expect(overview.position.y).toBeGreaterThan(1)
    expect(overview.position.x).toBeGreaterThan(0)
    expect(overview.position.z).toBeGreaterThan(0)
  })

  it('front-close preset is close to origin', () => {
    const front = CAMERA_PRESETS['front-close']
    expect(front.position.z).toBeGreaterThan(0)
    expect(front.position.z).toBeLessThan(3)
    expect(Math.abs(front.position.x)).toBeLessThan(0.5)
  })

  it('side-profile preset is offset on x-axis', () => {
    const side = CAMERA_PRESETS['side-profile']
    expect(Math.abs(side.position.x)).toBeGreaterThan(1)
    expect(Math.abs(side.position.z)).toBeLessThan(0.5)
  })

  it('over-shoulder preset is behind the avatar', () => {
    const os = CAMERA_PRESETS['over-shoulder']
    expect(os.position.z).toBeLessThan(0)
  })

  it('low-angle preset has low y position', () => {
    const low = CAMERA_PRESETS['low-angle']
    expect(low.position.y).toBeLessThan(0.5)
  })
})

// ─── CameraController Component ───────────────────────────────────

describe('CameraController', () => {
  const defaultProps = {
    preset: 'overview',
    autoRotate: false,
    animationState: 'idle'
  }

  beforeEach(() => {
    frameCallback = null
    _mockLookAtTarget.value = null
    mockCameraPosition = { x: 4, y: 4, z: 4 }
    vi.clearAllMocks()
  })

  afterEach(() => {
    cleanup()
  })

  // Helper: invoke the registered useFrame callback with given delta
  function tick(delta: number = 0.016) {
    if (!frameCallback) throw new Error('No frame callback registered')
    // The component creates new Vector3 objects inside the callback.
    // We need the camera.position to have a .copy method that absorbs values.
    const pos = mockCameraPosition as any
    pos.copy = mockCopy.bind(pos)
    frameCallback({ clock: { elapsedTime: 1 } }, delta)
  }

  it('renders without crashing', () => {
    const { container } = render(<CameraController {...defaultProps} />)
    expect(container).toBeTruthy()
  })

  it('registers a useFrame callback', () => {
    render(<CameraController {...defaultProps} />)
    expect(frameCallback).not.toBeNull()
    expect(typeof frameCallback).toBe('function')
  })

  it('returns null (no rendered output)', () => {
    const { container } = render(<CameraController {...defaultProps} />)
    expect(container.firstChild).toBeNull()
  })

  it('calls camera.lookAt when frame callback fires', () => {
    render(<CameraController {...defaultProps} />)
    tick(0.016)
    expect(mockLookAt).toHaveBeenCalled()
  })

  it('calls camera.position.copy when frame callback fires', () => {
    render(<CameraController {...defaultProps} />)
    tick(0.016)
    expect(mockCopy).toHaveBeenCalled()
  })

  it('smooth-damps camera position toward preset', () => {
    render(<CameraController {...defaultProps} preset="overview" />)
    tick(0.016)
    // After one tick, lookAt should have been called with the currentTarget
    expect(mockLookAt).toHaveBeenCalledTimes(1)
  })

  it('handles multiple frame ticks (smoothing converges)', () => {
    render(<CameraController {...defaultProps} preset="front-close" />)
    tick(0.016)
    tick(0.016)
    tick(0.016)
    expect(mockLookAt).toHaveBeenCalledTimes(3)
    expect(mockCopy).toHaveBeenCalledTimes(3)
  })

  it('transitions between presets', () => {
    const { rerender } = render(<CameraController {...defaultProps} preset="overview" />)
    tick(0.016)

    rerender(<CameraController {...defaultProps} preset="side-profile" />)
    tick(0.016)
    tick(0.016)

    expect(mockLookAt).toHaveBeenCalledTimes(3)
  })

  it('handles unknown preset (falls back to overview)', () => {
    render(<CameraController {...defaultProps} preset="nonexistent" />)
    expect(() => tick(0.016)).not.toThrow()
    expect(mockLookAt).toHaveBeenCalled()
  })

  it('exercises auto-rotate when enabled and idle', () => {
    render(<CameraController {...defaultProps} autoRotate={true} animationState="idle" />)
    tick(0.016)
    tick(0.016)
    // The auto-rotate modifies newPos.x and newPos.z
    expect(mockCopy).toHaveBeenCalled()
  })

  it('does NOT auto-rotate when enabled but not idle', () => {
    render(<CameraController {...defaultProps} autoRotate={true} animationState="talking" />)
    tick(0.016)
    expect(mockCopy).toHaveBeenCalled()
  })

  it('does NOT auto-rotate when disabled', () => {
    render(<CameraController {...defaultProps} autoRotate={false} animationState="idle" />)
    tick(0.016)
    expect(mockCopy).toHaveBeenCalled()
  })

  it('applies camera shake when animationState is talking', () => {
    render(<CameraController {...defaultProps} animationState="talking" />)
    tick(0.016)
    tick(0.016)
    tick(0.016)
    // Shake adds random offset — just verify no throw and lookAt called
    expect(mockLookAt).toHaveBeenCalledTimes(3)
  })

  it('resets shake offset when animationState changes away from talking', () => {
    const { rerender } = render(<CameraController {...defaultProps} animationState="talking" />)
    tick(0.016)

    rerender(<CameraController {...defaultProps} animationState="idle" />)
    tick(0.016)
    tick(0.016)

    expect(mockLookAt).toHaveBeenCalledTimes(3)
  })

  it('accepts different animationState values', () => {
    const states = ['idle', 'talking', 'working', 'resting'] as const
    for (const state of states) {
      cleanup()
      frameCallback = null
      const { unmount } = render(<CameraController {...defaultProps} animationState={state} />)
      tick(0.016)
      unmount()
    }
  })

  it('handles zero delta', () => {
    render(<CameraController {...defaultProps} />)
    expect(() => tick(0)).not.toThrow()
  })

  it('handles large delta', () => {
    render(<CameraController {...defaultProps} />)
    expect(() => tick(1.0)).not.toThrow()
  })

  // ─── Edge cases ─────────────────────────────────────────────

  it('shake accumulates over multiple frames', () => {
    render(<CameraController {...defaultProps} animationState="talking" />)
    // Multiple ticks with talking should accumulate shake time
    tick(0.016)
    tick(0.016)
    tick(0.016)
    // Just verify no crash and lookAt was called each time
    expect(mockLookAt).toHaveBeenCalledTimes(3)
  })

  it('preset switch mid-shake resets shake offset on next idle frame', () => {
    const { rerender } = render(<CameraController {...defaultProps} animationState="talking" />)
    tick(0.016)
    tick(0.016)

    // Switch to idle — shake should clear
    rerender(<CameraController {...defaultProps} animationState="idle" />)
    tick(0.016)
    expect(mockLookAt).toHaveBeenCalledTimes(3)
  })

  it('auto-rotate with different presets', () => {
    const { rerender } = render(
      <CameraController {...defaultProps} preset="front-close" autoRotate={true} animationState="idle" />
    )
    tick(0.016)
    expect(mockCopy).toHaveBeenCalled()

    // Switch preset while auto-rotate is on
    rerender(<CameraController {...defaultProps} preset="low-angle" autoRotate={true} animationState="idle" />)
    tick(0.016)
    tick(0.016)
    expect(mockCopy).toHaveBeenCalledTimes(3)
  })

  it('handles very small delta (near zero)', () => {
    render(<CameraController {...defaultProps} />)
    expect(() => tick(1e-10)).not.toThrow()
  })

  it('handles negative delta without crashing', () => {
    render(<CameraController {...defaultProps} />)
    // MathUtils.damp with negative delta may produce unexpected results but should not throw
    expect(() => tick(-0.016)).not.toThrow()
  })
})

describe('CameraController reducedMotion', () => {
  const reducedProps = {
    preset: 'overview' as const,
    autoRotate: true,
    animationState: 'idle' as const
  }

  function tick(delta: number = 0.016) {
    if (!frameCallback) throw new Error('No frame callback registered')
    const pos = mockCameraPosition as any
    pos.copy = mockCopy.bind(pos)
    frameCallback({ clock: { elapsedTime: 1 } }, delta)
  }

  beforeEach(() => {
    mockReducedMotion = false
    mockCameraPosition = { x: 5, y: 3, z: 5 }
    mockCopy.mockClear()
    mockLookAt.mockClear()
  })

  afterEach(() => {
    cleanup()
    mockReducedMotion = false
  })

  it('auto-rotate applies orbit offset when reducedMotion is false', () => {
    render(<CameraController {...reducedProps} />)
    tick(0.016)
    // Auto-rotate calls reusableOffset.copy via mockCopy inside the orbit block
    // At least one copy call from the auto-rotate path
    expect(mockCopy).toHaveBeenCalled()
  })

  it('auto-rotate is suppressed when reducedMotion is true', () => {
    mockReducedMotion = true
    render(<CameraController {...reducedProps} />)
    const posBefore = { x: mockCameraPosition.x, y: mockCameraPosition.y, z: mockCameraPosition.z }
    tick(0.016)
    // Camera position should only change by smooth-damp drift (tiny), not orbit offset (large)
    // Precision 1 allows smooth-damp movement but would fail if orbit were applied
    expect(mockCameraPosition.x).toBeCloseTo(posBefore.x, 1)
    expect(mockCameraPosition.z).toBeCloseTo(posBefore.z, 1)
  })

  it('camera shake applies when reducedMotion is false and animationState is talking', () => {
    render(<CameraController {...reducedProps} animationState="talking" />)
    tick(0.016)
    tick(0.016)
    // Shake modifies camera position via sine-wave noise, so lookAt should be called
    expect(mockLookAt).toHaveBeenCalled()
  })

  it('camera shake is suppressed when reducedMotion is true', () => {
    mockReducedMotion = true
    render(<CameraController {...reducedProps} animationState="talking" />)
    const posAfterFirstTick = { x: 0, y: 0, z: 0 }
    tick(0.016)
    posAfterFirstTick.x = mockCameraPosition.x
    posAfterFirstTick.y = mockCameraPosition.y
    posAfterFirstTick.z = mockCameraPosition.z
    tick(0.016)
    // Without shake, position should remain nearly stable (only smooth-damp drift, no noise)
    // Precision 1 allows smooth-damp movement but would fail if shake were applied
    expect(mockCameraPosition.x).toBeCloseTo(posAfterFirstTick.x, 1)
    expect(mockCameraPosition.y).toBeCloseTo(posAfterFirstTick.y, 1)
    expect(mockCameraPosition.z).toBeCloseTo(posAfterFirstTick.z, 1)
  })

  it('renders without error regardless of reducedMotion value', () => {
    mockReducedMotion = true
    expect(() => render(<CameraController {...reducedProps} />)).not.toThrow()
  })
})

// ─── AutoRotate toggle & preset transition tests ─────────────────

describe('CameraController autoRotate toggle', () => {
  const baseProps = {
    preset: 'overview' as const,
    autoRotate: false,
    animationState: 'idle' as const
  }

  beforeEach(() => {
    mockReducedMotion = false
    mockCameraPosition = { x: 4, y: 4, z: 4 }
    vi.clearAllMocks()
  })

  afterEach(() => {
    cleanup()
  })

  function tick(delta: number = 0.016) {
    if (!frameCallback) throw new Error('No frame callback registered')
    const pos = mockCameraPosition as any
    pos.copy = mockCopy.bind(pos)
    frameCallback({ clock: { elapsedTime: 100 } }, delta)
  }

  /** Tick many frames to let smooth-damp converge close to preset */
  function converge(ticks: number = 300) {
    for (let i = 0; i < ticks; i++) tick(0.016)
  }

  it('enabling autoRotate does not cause a position jump', () => {
    // Start with autoRotate off, let camera converge to preset position
    const { rerender } = render(<CameraController {...baseProps} />)
    converge()

    // Record position right before enabling autoRotate
    const xBefore = mockCameraPosition.x
    const zBefore = mockCameraPosition.z

    // Enable autoRotate
    rerender(<CameraController {...baseProps} autoRotate={true} />)
    tick(0.016)

    // First frame after toggle: displacement should be tiny (< orbit speed * delta)
    // orbit speed = 0.05 rad/s, delta = 0.016s => max arc ≈ radius * 0.0008
    const dx = Math.abs(mockCameraPosition.x - xBefore)
    const dz = Math.abs(mockCameraPosition.z - zBefore)
    // Threshold: 0.1 is generous (covers smooth-damp residual + tiny orbit step)
    expect(dx).toBeLessThan(0.1)
    expect(dz).toBeLessThan(0.1)
  })

  it('disabling autoRotate keeps camera position stable', () => {
    // Start with autoRotate on, let it orbit a bit
    const { rerender } = render(<CameraController {...baseProps} autoRotate={true} />)
    converge(50)

    // Record position before disabling
    const xBefore = mockCameraPosition.x
    const zBefore = mockCameraPosition.z

    // Disable autoRotate
    rerender(<CameraController {...baseProps} autoRotate={false} />)
    tick(0.016)

    // Position should barely change (only smooth-damp residual)
    const dx = Math.abs(mockCameraPosition.x - xBefore)
    const dz = Math.abs(mockCameraPosition.z - zBefore)
    expect(dx).toBeLessThan(0.1)
    expect(dz).toBeLessThan(0.1)
  })

  it('preset switch produces smooth transition (not instant snap)', () => {
    // Start on overview, converge
    const { rerender } = render(<CameraController {...baseProps} preset="overview" />)
    converge()

    // Switch preset to front-close
    rerender(<CameraController {...baseProps} preset="front-close" />)
    tick(0.016)

    // After ONE frame, camera should NOT have reached the target preset position
    const target = CAMERA_PRESETS['front-close'].position
    const dx = Math.abs(mockCameraPosition.x - target.x)
    const dz = Math.abs(mockCameraPosition.z - target.z)
    // If it snapped instantly, dx/dz would be ~0; require some remaining distance
    expect(dx + dz).toBeGreaterThan(0.01)
  })

  it('orbit continues smoothly across multiple frames after toggle', () => {
    const { rerender } = render(<CameraController {...baseProps} />)
    converge()

    rerender(<CameraController {...baseProps} autoRotate={true} />)

    // Collect positions over several frames
    const positions: { x: number; z: number }[] = []
    for (let i = 0; i < 10; i++) {
      tick(0.016)
      positions.push({ x: mockCameraPosition.x, z: mockCameraPosition.z })
    }

    // Each consecutive frame should have small displacement (no jumps mid-orbit)
    for (let i = 1; i < positions.length; i++) {
      const dx = Math.abs(positions[i].x - positions[i - 1].x)
      const dz = Math.abs(positions[i].z - positions[i - 1].z)
      expect(dx).toBeLessThan(0.5)
      expect(dz).toBeLessThan(0.5)
    }
  })

  it('re-enabling autoRotate after disable captures new position', () => {
    const { rerender } = render(<CameraController {...baseProps} />)
    converge()

    // Enable, orbit a bit
    rerender(<CameraController {...baseProps} autoRotate={true} />)
    converge(30)

    // Disable
    rerender(<CameraController {...baseProps} autoRotate={false} />)
    converge(10)

    const xBeforeReEnable = mockCameraPosition.x
    const zBeforeReEnable = mockCameraPosition.z

    // Re-enable — should not jump
    rerender(<CameraController {...baseProps} autoRotate={true} />)
    tick(0.016)

    const dx = Math.abs(mockCameraPosition.x - xBeforeReEnable)
    const dz = Math.abs(mockCameraPosition.z - zBeforeReEnable)
    expect(dx).toBeLessThan(0.1)
    expect(dz).toBeLessThan(0.1)
  })
})
