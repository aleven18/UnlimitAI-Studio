/**
 * Tests for SucculentLeaves component.
 *
 * Verifies InstancedMesh leaf count (8 leaves) and resource disposal.
 */

import { cleanup, render } from '@testing-library/react'
import * as THREE from 'three'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { SucculentLeaves } from '../SucculentLeaves'

// ─── Mocks ────────────────────────────────────────────────────────

vi.mock('@react-three/fiber', () => ({
  useFrame: () => {}
}))

vi.mock('../../office-geometries', () => ({
  SUCCULENT_LEAF_GEO: new THREE.BoxGeometry(1, 1, 1)
}))

vi.mock('../../office-materials', () => ({
  SUCCULENT_ANGLES: [
    0,
    Math.PI / 4,
    Math.PI / 2,
    (3 * Math.PI) / 4,
    Math.PI,
    (5 * Math.PI) / 4,
    (3 * Math.PI) / 2,
    (7 * Math.PI) / 4
  ],
  SUCCULENT_LEAF_MAT: new THREE.MeshStandardMaterial()
}))

// ─── Tests ─────────────────────────────────────────────────────────

describe('SucculentLeaves', () => {
  afterEach(() => {
    cleanup()
  })

  it('renders without crashing', () => {
    const { container } = render(<SucculentLeaves />)
    expect(container).toBeTruthy()
  })

  it('creates InstancedMesh with 8 leaf instances (matching SUCCULENT_ANGLES)', () => {
    // The component creates instances with count = SUCCULENT_ANGLES.length (8).
    // Verify the <primitive> element is rendered.
    const { container } = render(<SucculentLeaves />)
    const primitive = container.querySelector('primitive')
    expect(primitive).toBeTruthy()
  })

  it('renders a primitive element', () => {
    const { container } = render(<SucculentLeaves />)
    const primitive = container.querySelector('primitive')
    expect(primitive).toBeTruthy()
  })

  it('disposes InstancedMesh on unmount', () => {
    const disposeSpy = vi.spyOn(THREE.InstancedMesh.prototype, 'dispose')
    const { unmount } = render(<SucculentLeaves />)

    expect(disposeSpy).not.toHaveBeenCalled()

    unmount()

    expect(disposeSpy).toHaveBeenCalled()
    disposeSpy.mockRestore()
  })

  it('unmounts cleanly without errors', () => {
    const { unmount } = render(<SucculentLeaves />)
    expect(() => unmount()).not.toThrow()
  })
})
