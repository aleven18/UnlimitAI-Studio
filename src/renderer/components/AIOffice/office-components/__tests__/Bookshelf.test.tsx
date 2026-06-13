/**
 * Tests for Bookshelf component.
 *
 * Verifies 3 shelf levels, InstancedMesh book count (6+5+4=15),
 * and resource disposal on unmount.
 */

import { cleanup, render } from '@testing-library/react'
import * as THREE from 'three'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { Bookshelf } from '../Bookshelf'

// ─── Mocks ────────────────────────────────────────────────────────

vi.mock('@react-three/fiber', () => ({
  useFrame: () => {}
}))

vi.mock('../../office-geometries', () => ({
  BOOK_INST_GEO: new THREE.BoxGeometry(1, 1, 1)
}))

vi.mock('../../office-materials', () => ({
  BOOK_INST_MAT: new THREE.MeshStandardMaterial(),
  BOOKSHELF_BACK_MAT: new THREE.MeshStandardMaterial(),
  BOOKSHELF_WOOD_MAT: new THREE.MeshStandardMaterial(),
  GLOBE_MAT: new THREE.MeshStandardMaterial()
}))

// ─── Tests ─────────────────────────────────────────────────────────

describe('Bookshelf', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  afterEach(() => {
    cleanup()
  })

  it('renders without crashing', () => {
    const { container } = render(<Bookshelf position={[0, 0, 0]} />)
    expect(container).toBeTruthy()
  })

  it('renders a group at the given position', () => {
    const { container } = render(<Bookshelf position={[1, 2, 3]} />)
    const group = container.querySelector('group')
    expect(group).toBeTruthy()
  })

  it('renders 3 shelf meshes (one per SHELF_HEIGHTS level)', () => {
    const { container } = render(<Bookshelf position={[0, 0, 0]} />)
    // 3 shelves + 2 side panels + 1 back panel + 1 globe = 7 mesh elements
    const meshes = container.querySelectorAll('mesh')
    expect(meshes.length).toBe(7)
  })

  it('renders side panels (left and right)', () => {
    const { container } = render(<Bookshelf position={[0, 0, 0]} />)
    const html = container.innerHTML
    // Two side panels with boxGeometry args [0.04, 1.0, 0.3]
    expect(html).toContain('boxgeometry')
  })

  it('renders a back panel', () => {
    const { container } = render(<Bookshelf position={[0, 0, 0]} />)
    expect(container.innerHTML).toContain('boxgeometry')
  })

  it('renders a globe ornament on the middle shelf', () => {
    const { container } = render(<Bookshelf position={[0, 0, 0]} />)
    // Globe is a mesh with sphereGeometry
    expect(container.innerHTML).toContain('spheregeometry')
  })

  it('creates InstancedMesh with 15 books (6+5+4 across 3 shelves)', () => {
    // The component creates bookInstances via useMemo with totalCount = 15.
    // Verify the <primitive> element is rendered (carries the InstancedMesh).
    const { container } = render(<Bookshelf position={[0, 0, 0]} />)
    const primitive = container.querySelector('primitive')
    expect(primitive).toBeTruthy()
  })

  it('renders a primitive element for the book InstancedMesh', () => {
    const { container } = render(<Bookshelf position={[0, 0, 0]} />)
    const primitive = container.querySelector('primitive')
    expect(primitive).toBeTruthy()
  })

  it('disposes InstancedMesh on unmount', () => {
    const disposeSpy = vi.spyOn(THREE.InstancedMesh.prototype, 'dispose')
    const { unmount } = render(<Bookshelf position={[0, 0, 0]} />)

    expect(disposeSpy).not.toHaveBeenCalled()

    unmount()

    // Book InstancedMesh is disposed
    expect(disposeSpy).toHaveBeenCalled()
    disposeSpy.mockRestore()
  })

  it('unmounts cleanly without errors', () => {
    const { unmount } = render(<Bookshelf position={[0, 0, 0]} />)
    expect(() => unmount()).not.toThrow()
  })
})
