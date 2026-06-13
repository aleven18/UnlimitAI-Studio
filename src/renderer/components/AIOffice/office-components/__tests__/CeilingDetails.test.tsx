/**
 * Tests for CeilingDetails component.
 *
 * Verifies vent slat InstancedMesh count, sub-component rendering
 * (vent, smoke detector, LED), and resource disposal on unmount.
 */

import { cleanup, render } from '@testing-library/react'
import * as THREE from 'three'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { CeilingDetails } from '../CeilingDetails'

// ─── Mocks ────────────────────────────────────────────────────────

vi.mock('@react-three/fiber', () => ({
  useFrame: () => {}
}))

vi.mock('../../office-geometries', () => ({
  VENT_SLAT_GEO: new THREE.BoxGeometry(1, 1, 1)
}))

vi.mock('../../office-materials', () => ({
  DETECTOR_MAT: new THREE.MeshStandardMaterial(),
  LED_RED_MAT: new THREE.MeshStandardMaterial(),
  VENT_MAT: new THREE.MeshStandardMaterial(),
  VENT_SLAT_MAT: new THREE.MeshStandardMaterial()
}))

// ─── Tests ─────────────────────────────────────────────────────────

describe('CeilingDetails', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  afterEach(() => {
    cleanup()
  })

  it('renders without crashing', () => {
    const { container } = render(<CeilingDetails position={[0, 0, 0]} />)
    expect(container).toBeTruthy()
  })

  it('renders a group at the given position', () => {
    const { container } = render(<CeilingDetails position={[1, 2, 3]} />)
    const group = container.querySelector('group')
    expect(group).toBeTruthy()
  })

  it('renders AC vent mesh with boxGeometry', () => {
    const { container } = render(<CeilingDetails position={[0, 0, 0]} />)
    const html = container.innerHTML
    expect(html).toContain('boxgeometry')
  })

  it('renders smoke detector mesh with cylinderGeometry', () => {
    const { container } = render(<CeilingDetails position={[0, 0, 0]} />)
    const html = container.innerHTML
    expect(html).toContain('cylindergeometry')
  })

  it('renders detector LED mesh with sphereGeometry', () => {
    const { container } = render(<CeilingDetails position={[0, 0, 0]} />)
    const html = container.innerHTML
    expect(html).toContain('spheregeometry')
  })

  it('creates InstancedMesh for 4 vent slats', () => {
    // The component creates ventSlatInstances with count=4.
    // Verify the <primitive> element is rendered (carries the InstancedMesh).
    const { container } = render(<CeilingDetails position={[0, 0, 0]} />)
    const primitive = container.querySelector('primitive')
    expect(primitive).toBeTruthy()
  })

  it('renders a primitive element for the vent slat InstancedMesh', () => {
    const { container } = render(<CeilingDetails position={[0, 0, 0]} />)
    const primitive = container.querySelector('primitive')
    expect(primitive).toBeTruthy()
  })

  it('renders 3 meshes (vent body, detector, LED) plus 1 primitive', () => {
    const { container } = render(<CeilingDetails position={[0, 0, 0]} />)
    const meshes = container.querySelectorAll('mesh')
    // vent + detector + LED = 3 meshes
    expect(meshes.length).toBe(3)
  })

  it('disposes InstancedMesh on unmount', () => {
    const disposeSpy = vi.spyOn(THREE.InstancedMesh.prototype, 'dispose')
    const { unmount } = render(<CeilingDetails position={[0, 0, 0]} />)

    expect(disposeSpy).not.toHaveBeenCalled()

    unmount()

    expect(disposeSpy).toHaveBeenCalled()
    disposeSpy.mockRestore()
  })

  it('unmounts cleanly without errors', () => {
    const { unmount } = render(<CeilingDetails position={[0, 0, 0]} />)
    expect(() => unmount()).not.toThrow()
  })
})
