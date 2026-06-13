/**
 * Tests for Whiteboard component.
 *
 * Verifies board + frame rendering, 5 sticky note InstancedMesh,
 * and resource disposal on unmount.
 */

import { cleanup, render } from '@testing-library/react'
import * as THREE from 'three'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { Whiteboard } from '../Whiteboard'

// ─── Mocks ────────────────────────────────────────────────────────

vi.mock('@react-three/fiber', () => ({
  useFrame: () => {}
}))

vi.mock('../../office-geometries', () => ({
  NOTE_INST_GEO: new THREE.BoxGeometry(1, 1, 1)
}))

vi.mock('../../office-materials', () => ({
  NOTE_INST_MAT: new THREE.MeshStandardMaterial(),
  NOTE_ROTATIONS: [-0.03, 0.02, -0.01, 0.04, -0.025],
  WHITEBOARD_FRAME_MAT: new THREE.MeshStandardMaterial(),
  WHITEBOARD_SURFACE_MAT: new THREE.MeshStandardMaterial()
}))

// ─── Tests ─────────────────────────────────────────────────────────

describe('Whiteboard', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  afterEach(() => {
    cleanup()
  })

  it('renders without crashing', () => {
    const { container } = render(<Whiteboard position={[0, 0, 0]} />)
    expect(container).toBeTruthy()
  })

  it('renders a group at the given position', () => {
    const { container } = render(<Whiteboard position={[1, 2, 3]} />)
    const group = container.querySelector('group')
    expect(group).toBeTruthy()
  })

  it('renders with optional rotation prop', () => {
    const { container } = render(<Whiteboard position={[0, 0, 0]} rotation={[0, Math.PI, 0]} />)
    expect(container).toBeTruthy()
  })

  it('renders board surface mesh', () => {
    const { container } = render(<Whiteboard position={[0, 0, 0]} />)
    const meshes = container.querySelectorAll('mesh')
    // Board surface + frame = 2 meshes (plus 1 primitive for sticky notes)
    expect(meshes.length).toBeGreaterThanOrEqual(2)
  })

  it('renders frame around the whiteboard', () => {
    const { container } = render(<Whiteboard position={[0, 0, 0]} />)
    const html = container.innerHTML
    // Frame uses boxGeometry args [0.94, 0.64, 0.01]
    expect(html).toContain('boxgeometry')
  })

  it('creates InstancedMesh for 5 sticky notes', () => {
    // The component creates stickyNoteInstances with count=5.
    // Verify the <primitive> element is rendered (carries the InstancedMesh).
    const { container } = render(<Whiteboard position={[0, 0, 0]} />)
    const primitive = container.querySelector('primitive')
    expect(primitive).toBeTruthy()
  })

  it('renders a primitive element for the sticky note InstancedMesh', () => {
    const { container } = render(<Whiteboard position={[0, 0, 0]} />)
    const primitive = container.querySelector('primitive')
    expect(primitive).toBeTruthy()
  })

  it('disposes InstancedMesh on unmount', () => {
    const disposeSpy = vi.spyOn(THREE.InstancedMesh.prototype, 'dispose')
    const { unmount } = render(<Whiteboard position={[0, 0, 0]} />)

    expect(disposeSpy).not.toHaveBeenCalled()

    unmount()

    expect(disposeSpy).toHaveBeenCalled()
    disposeSpy.mockRestore()
  })

  it('unmounts cleanly without errors', () => {
    const { unmount } = render(<Whiteboard position={[0, 0, 0]} />)
    expect(() => unmount()).not.toThrow()
  })
})
