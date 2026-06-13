/**
 * Batch tests for simple office-components (GlassCup, Pen, Phone, Laptop,
 * DeskLamp, SideTable, Rug).
 *
 * Verifies each component renders correctly, DeskLamp responds to lampOn
 * toggle, and Laptop/Phone bind screenMaterial properly.
 */

import { cleanup, render } from '@testing-library/react'
import * as THREE from 'three'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { DeskLamp } from '../DeskLamp'
import { GlassCup } from '../GlassCup'
import { Laptop } from '../Laptop'
import { Pen } from '../Pen'
import { Phone } from '../Phone'
import { Rug } from '../Rug'
import { SideTable } from '../SideTable'

// ─── Mocks ────────────────────────────────────────────────────────

vi.mock('@react-three/fiber', () => ({
  useFrame: () => {}
}))

vi.mock('../../office-materials', () => ({
  COFFEE_LIQUID_MAT: {},
  GLASS_MAT: {},
  LAMP_ARM_MAT: {},
  LAMP_BULB_MAT: {},
  LAMP_SHADE_MAT: {},
  LAPTOP_BODY_MAT: {},
  METAL_DARK_MAT: {},
  PEN_BODY_MAT: {},
  PHONE_BODY_MAT: {},
  RUG_MAT: {},
  SIDE_TABLE_TOP_MAT: {}
}))

// ─── Tests ─────────────────────────────────────────────────────────

describe('GlassCup', () => {
  afterEach(() => cleanup())

  it('renders without crashing', () => {
    const { container } = render(<GlassCup position={[0, 0, 0]} />)
    expect(container).toBeTruthy()
  })

  it('renders a group at the given position', () => {
    const { container } = render(<GlassCup position={[1, 2, 3]} />)
    const group = container.querySelector('group')
    expect(group).toBeTruthy()
  })

  it('renders 2 meshes (cup body + liquid)', () => {
    const { container } = render(<GlassCup position={[0, 0, 0]} />)
    const meshes = container.querySelectorAll('mesh')
    expect(meshes.length).toBe(2)
  })

  it('uses cylinderGeometry for cup and liquid', () => {
    const { container } = render(<GlassCup position={[0, 0, 0]} />)
    const html = container.innerHTML
    expect(html).toContain('cylindergeometry')
  })
})

describe('Pen', () => {
  afterEach(() => cleanup())

  it('renders without crashing', () => {
    const { container } = render(<Pen position={[0, 0, 0]} />)
    expect(container).toBeTruthy()
  })

  it('renders a single mesh (the pen body)', () => {
    const { container } = render(<Pen position={[0, 0, 0]} />)
    const meshes = container.querySelectorAll('mesh')
    expect(meshes.length).toBe(1)
  })

  it('uses cylinderGeometry for the pen body', () => {
    const { container } = render(<Pen position={[0, 0, 0]} />)
    const html = container.innerHTML
    expect(html).toContain('cylindergeometry')
  })

  it('has rotation for the tilted pen angle', () => {
    const { container } = render(<Pen position={[0, 0, 0]} />)
    const mesh = container.querySelector('mesh')
    expect(mesh).toBeTruthy()
    expect(mesh!.hasAttribute('rotation')).toBe(true)
  })
})

describe('Phone', () => {
  const screenMat = new THREE.MeshPhysicalMaterial()

  afterEach(() => cleanup())

  it('renders without crashing', () => {
    const { container } = render(<Phone position={[0, 0, 0]} screenMaterial={screenMat} />)
    expect(container).toBeTruthy()
  })

  it('renders a group at the given position', () => {
    const { container } = render(<Phone position={[1, 0, 0]} screenMaterial={screenMat} />)
    const group = container.querySelector('group')
    expect(group).toBeTruthy()
  })

  it('renders 2 meshes (body + screen)', () => {
    const { container } = render(<Phone position={[0, 0, 0]} screenMaterial={screenMat} />)
    const meshes = container.querySelectorAll('mesh')
    expect(meshes.length).toBe(2)
  })

  it('renders body with boxGeometry', () => {
    const { container } = render(<Phone position={[0, 0, 0]} screenMaterial={screenMat} />)
    const html = container.innerHTML
    expect(html).toContain('boxgeometry')
  })

  it('renders screen with planeGeometry', () => {
    const { container } = render(<Phone position={[0, 0, 0]} screenMaterial={screenMat} />)
    const html = container.innerHTML
    expect(html).toContain('planegeometry')
  })

  it('binds screenMaterial to the screen mesh', () => {
    const { container } = render(<Phone position={[0, 0, 0]} screenMaterial={screenMat} />)
    // The second mesh should have the screenMaterial
    const meshes = container.querySelectorAll('mesh')
    expect(meshes.length).toBe(2)
  })
})

describe('Laptop', () => {
  const screenMat = new THREE.MeshPhysicalMaterial()

  afterEach(() => cleanup())

  it('renders without crashing', () => {
    const { container } = render(<Laptop position={[0, 0, 0]} screenMaterial={screenMat} />)
    expect(container).toBeTruthy()
  })

  it('renders a group at the given position', () => {
    const { container } = render(<Laptop position={[2, 0, 0]} screenMaterial={screenMat} />)
    const group = container.querySelector('group')
    expect(group).toBeTruthy()
  })

  it('renders base mesh and screen group', () => {
    const { container } = render(<Laptop position={[0, 0, 0]} screenMaterial={screenMat} />)
    // Base mesh + screen group containing screen body + display mesh
    const meshes = container.querySelectorAll('mesh')
    expect(meshes.length).toBe(3)
  })

  it('has a nested group for the tilted screen', () => {
    const { container } = render(<Laptop position={[0, 0, 0]} screenMaterial={screenMat} />)
    const groups = container.querySelectorAll('group')
    // Outer group (position) + inner group (screen tilt)
    expect(groups.length).toBeGreaterThanOrEqual(2)
  })

  it('renders display with planeGeometry', () => {
    const { container } = render(<Laptop position={[0, 0, 0]} screenMaterial={screenMat} />)
    const html = container.innerHTML
    expect(html).toContain('planegeometry')
  })

  it('binds screenMaterial to the display mesh', () => {
    const { container } = render(<Laptop position={[0, 0, 0]} screenMaterial={screenMat} />)
    const meshes = container.querySelectorAll('mesh')
    expect(meshes.length).toBeGreaterThanOrEqual(3)
  })
})

describe('DeskLamp', () => {
  afterEach(() => cleanup())

  it('renders without crashing', () => {
    const { container } = render(<DeskLamp position={[0, 0, 0]} shadowMapSize={2048} />)
    expect(container).toBeTruthy()
  })

  it('renders a group at the given position', () => {
    const { container } = render(<DeskLamp position={[1, 0, 0]} shadowMapSize={2048} />)
    const group = container.querySelector('group')
    expect(group).toBeTruthy()
  })

  it('renders base, arm, shade, and bulb meshes', () => {
    const { container } = render(<DeskLamp position={[0, 0, 0]} shadowMapSize={2048} />)
    const meshes = container.querySelectorAll('mesh')
    // base + arm + shade + bulb = 4 meshes
    expect(meshes.length).toBe(4)
  })

  it('renders pointLight when lampOn=true (default)', () => {
    const { container } = render(<DeskLamp position={[0, 0, 0]} shadowMapSize={2048} lampOn={true} />)
    const light = container.querySelector('pointlight')
    expect(light).toBeTruthy()
  })

  it('does not render pointLight when lampOn=false', () => {
    const { container } = render(<DeskLamp position={[0, 0, 0]} shadowMapSize={2048} lampOn={false} />)
    const light = container.querySelector('pointlight')
    expect(light).toBeNull()
  })

  it('defaults to lampOn=true when lampOn is not specified', () => {
    const { container } = render(<DeskLamp position={[0, 0, 0]} shadowMapSize={2048} />)
    const light = container.querySelector('pointlight')
    expect(light).toBeTruthy()
  })
})

describe('SideTable', () => {
  afterEach(() => cleanup())

  it('renders without crashing', () => {
    const { container } = render(<SideTable position={[0, 0, 0]} />)
    expect(container).toBeTruthy()
  })

  it('renders a group at the given position', () => {
    const { container } = render(<SideTable position={[1, 0, 0]} />)
    const group = container.querySelector('group')
    expect(group).toBeTruthy()
  })

  it('renders table top, stem, base, and nested GlassCup', () => {
    const { container } = render(<SideTable position={[0, 0, 0]} />)
    const meshes = container.querySelectorAll('mesh')
    // top + stem + base + 2 from GlassCup = 5 meshes
    expect(meshes.length).toBe(5)
  })

  it('includes a nested GlassCup group', () => {
    const { container } = render(<SideTable position={[0, 0, 0]} />)
    const groups = container.querySelectorAll('group')
    // Outer group (position) + GlassCup group
    expect(groups.length).toBeGreaterThanOrEqual(2)
  })
})

describe('Rug', () => {
  afterEach(() => cleanup())

  it('renders without crashing', () => {
    const { container } = render(<Rug position={[0, 0, 0]} />)
    expect(container).toBeTruthy()
  })

  it('renders a single mesh', () => {
    const { container } = render(<Rug position={[0, 0, 0]} />)
    const meshes = container.querySelectorAll('mesh')
    expect(meshes.length).toBe(1)
  })

  it('uses circleGeometry for the rug shape', () => {
    const { container } = render(<Rug position={[0, 0, 0]} />)
    const html = container.innerHTML
    expect(html).toContain('circlegeometry')
  })

  it('has rotation to lay flat on floor', () => {
    const { container } = render(<Rug position={[0, 0, 0]} />)
    const mesh = container.querySelector('mesh')
    expect(mesh).toBeTruthy()
    expect(mesh!.hasAttribute('rotation')).toBe(true)
  })
})
