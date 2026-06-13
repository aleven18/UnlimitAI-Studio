/**
 * Tests for PottedPlant component.
 *
 * Verifies 3 plant variants (leafy, cactus, succulent) render correctly
 * with their distinct sub-components.
 */

import { cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { PottedPlant } from '../PottedPlant'

// ─── Mocks ────────────────────────────────────────────────────────

vi.mock('@react-three/fiber', () => ({
  useFrame: () => {}
}))

vi.mock('../../office-materials', () => ({
  CACTUS_GREEN_MAT: {},
  CERAMIC_POT_MAT: {},
  LEAF_CLUSTER_A_MAT: {},
  LEAF_CLUSTER_B_MAT: {},
  LEAF_CLUSTER_C_MAT: {},
  PLANT_STEM_MAT: {},
  SOIL_MAT: {},
  SUCCULENT_CENTER_MAT: {},
  TERRACOTTA_MAT: {}
}))

vi.mock('../SucculentLeaves', () => ({
  SucculentLeaves: () => null
}))

// ─── Tests ─────────────────────────────────────────────────────────

describe('PottedPlant', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  afterEach(() => {
    cleanup()
  })

  // ─── Common ──────────────────────────────────────────────────

  it('renders without crashing', () => {
    const { container } = render(<PottedPlant position={[0, 0, 0]} />)
    expect(container).toBeTruthy()
  })

  it('renders a group at the given position', () => {
    const { container } = render(<PottedPlant position={[1, 0, 0]} />)
    const group = container.querySelector('group')
    expect(group).toBeTruthy()
  })

  it('defaults to leafy variant when no variant prop is given', () => {
    const { container } = render(<PottedPlant position={[0, 0, 0]} />)
    // Leafy has 3 leaf cluster spheres — check for sphereGeometry
    const meshes = container.querySelectorAll('mesh')
    expect(meshes.length).toBeGreaterThan(3)
  })

  // ─── Leafy variant ──────────────────────────────────────────

  describe('leafy variant', () => {
    it('renders leafy variant correctly', () => {
      const { container } = render(<PottedPlant position={[0, 0, 0]} variant="leafy" />)
      expect(container).toBeTruthy()
    })

    it('has pot, soil, stem, and 3 leaf clusters', () => {
      const { container } = render(<PottedPlant position={[0, 0, 0]} variant="leafy" />)
      // pot (cylinder) + soil (cylinder) + stem (cylinder) + 3 leaf spheres = 6 meshes
      const meshes = container.querySelectorAll('mesh')
      expect(meshes.length).toBe(6)
    })

    it('uses cylinderGeometry for pot and stem', () => {
      const { container } = render(<PottedPlant position={[0, 0, 0]} variant="leafy" />)
      const html = container.innerHTML
      expect(html).toContain('cylindergeometry')
    })

    it('uses sphereGeometry for leaf clusters', () => {
      const { container } = render(<PottedPlant position={[0, 0, 0]} variant="leafy" />)
      const html = container.innerHTML
      expect(html).toContain('spheregeometry')
    })
  })

  // ─── Cactus variant ─────────────────────────────────────────

  describe('cactus variant', () => {
    it('renders cactus variant correctly', () => {
      const { container } = render(<PottedPlant position={[0, 0, 0]} variant="cactus" />)
      expect(container).toBeTruthy()
    })

    it('has terracotta pot, soil, cactus body, and arm', () => {
      const { container } = render(<PottedPlant position={[0, 0, 0]} variant="cactus" />)
      // pot + soil + body + arm = 4 meshes
      const meshes = container.querySelectorAll('mesh')
      expect(meshes.length).toBe(4)
    })

    it('uses cylinderGeometry for cactus body and arm', () => {
      const { container } = render(<PottedPlant position={[0, 0, 0]} variant="cactus" />)
      const html = container.innerHTML
      expect(html).toContain('cylindergeometry')
    })

    it('does not render leaf cluster spheres', () => {
      const { container } = render(<PottedPlant position={[0, 0, 0]} variant="cactus" />)
      const html = container.innerHTML
      // Cactus only uses cylinderGeometry, no sphereGeometry
      expect(html).not.toContain('spheregeometry')
    })
  })

  // ─── Succulent variant ──────────────────────────────────────

  describe('succulent variant', () => {
    it('renders succulent variant correctly', () => {
      const { container } = render(<PottedPlant position={[0, 0, 0]} variant="succulent" />)
      expect(container).toBeTruthy()
    })

    it('has ceramic pot and center sphere (SucculentLeaves is mocked)', () => {
      const { container } = render(<PottedPlant position={[0, 0, 0]} variant="succulent" />)
      // SucculentLeaves is mocked to null, so only pot (cylinder) + center (sphere) = 2 meshes
      const meshes = container.querySelectorAll('mesh')
      expect(meshes.length).toBe(2)
    })

    it('uses cylinderGeometry for the ceramic pot', () => {
      const { container } = render(<PottedPlant position={[0, 0, 0]} variant="succulent" />)
      const html = container.innerHTML
      expect(html).toContain('cylindergeometry')
    })
  })

  // ─── Different sub-components per variant ─────────────────────

  describe('variant differentiation', () => {
    it('leafy has more meshes than cactus', () => {
      const { container: leafyContainer } = render(<PottedPlant position={[0, 0, 0]} variant="leafy" />)
      const leafyCount = leafyContainer.querySelectorAll('mesh').length

      cleanup()

      const { container: cactusContainer } = render(<PottedPlant position={[0, 0, 0]} variant="cactus" />)
      const cactusCount = cactusContainer.querySelectorAll('mesh').length

      expect(leafyCount).toBeGreaterThan(cactusCount)
    })

    it('succulent has fewer meshes than leafy (SucculentLeaves mocked)', () => {
      const { container: leafyContainer } = render(<PottedPlant position={[0, 0, 0]} variant="leafy" />)
      const leafyCount = leafyContainer.querySelectorAll('mesh').length

      cleanup()

      const { container: succulentContainer } = render(<PottedPlant position={[0, 0, 0]} variant="succulent" />)
      const succulentCount = succulentContainer.querySelectorAll('mesh').length

      // leafy has 6 meshes, succulent has 2 (SucculentLeaves mocked to null)
      expect(leafyCount).toBeGreaterThan(succulentCount)
    })

    it('all 3 variants render successfully', () => {
      const variants: Array<'leafy' | 'cactus' | 'succulent'> = ['leafy', 'cactus', 'succulent']
      for (const variant of variants) {
        const { container, unmount } = render(<PottedPlant position={[0, 0, 0]} variant={variant} />)
        expect(container.innerHTML).toBeTruthy()
        unmount()
      }
    })
  })
})
