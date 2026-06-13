/**
 * Shared module-level materials for the OfficeRoom scene.
 *
 * These are created once at module load and never disposed (except when the
 * WebGL context is lost). Keeping them here avoids per-render allocations
 * and ensures consistent appearance across sub-components.
 */
import * as THREE from 'three'

/** Base material for instanced sticky notes — white so per-instance color passes through */
export const NOTE_INST_MAT = new THREE.MeshPhysicalMaterial({ roughness: 0.8, side: THREE.DoubleSide })

/** Base material for instanced books — white so per-instance color passes through */
export const BOOK_INST_MAT = new THREE.MeshPhysicalMaterial({ roughness: 0.7 })

/** Succulent leaf angles (positions derived from cos/sin) */
export const SUCCULENT_ANGLES = [0, 0.7, 1.4, 2.1, 2.8, 3.5, 4.2, 5.0]

/** Shared normal scale for wall materials — avoids new Vector2 per render */
export const WALL_NORMAL_SCALE = new THREE.Vector2(0.3, 0.3)

/** Deterministic rotations for whiteboard sticky notes — avoids Math.random() flicker */
export const NOTE_ROTATIONS = [-0.03, 0.02, -0.01, 0.04, -0.025]

// ─── General Materials ─────────────────────────────────────────────

export const METAL_DARK_MAT = new THREE.MeshPhysicalMaterial({
  color: '#333',
  metalness: 0.9,
  roughness: 0.15,
  clearcoat: 0.3,
  clearcoatRoughness: 0.2
})
export const DESK_LEG_MAT = new THREE.MeshPhysicalMaterial({
  color: '#4a4a4a',
  metalness: 0.9,
  roughness: 0.15,
  clearcoat: 0.2
})
export const PERIPHERAL_MAT = new THREE.MeshPhysicalMaterial({
  color: '#444',
  roughness: 0.4,
  metalness: 0.3
})
export const BOOKSHELF_WOOD_MAT = new THREE.MeshPhysicalMaterial({
  color: '#8b6f4e',
  roughness: 0.35,
  metalness: 0.0,
  clearcoat: 0.1
})

// ─── DeskLamp ──────────────────────────────────────────────────────

export const LAMP_ARM_MAT = new THREE.MeshPhysicalMaterial({
  color: '#444',
  metalness: 0.8,
  roughness: 0.2
})
export const LAMP_SHADE_MAT = new THREE.MeshPhysicalMaterial({
  color: '#e8ddd0',
  roughness: 0.6,
  side: THREE.DoubleSide
})
export const LAMP_BULB_MAT = new THREE.MeshPhysicalMaterial({
  color: '#fff5e0',
  emissive: '#ffcc77',
  emissiveIntensity: 1.2,
  transmission: 0.4,
  roughness: 0.1
})

// ─── GlassCup ──────────────────────────────────────────────────────

export const GLASS_MAT = new THREE.MeshPhysicalMaterial({
  color: '#ffffff',
  roughness: 0.02,
  metalness: 0.0,
  transmission: 0.95,
  ior: 1.52,
  thickness: 0.03,
  transparent: true,
  opacity: 0.25,
  clearcoat: 1.0,
  clearcoatRoughness: 0.05
})
export const COFFEE_LIQUID_MAT = new THREE.MeshPhysicalMaterial({
  color: '#3e2212',
  roughness: 0.2,
  transmission: 0.4
})

// ─── Pen ────────────────────────────────────────────────────────────

export const PEN_BODY_MAT = new THREE.MeshPhysicalMaterial({
  color: '#1a1a2e',
  metalness: 0.6,
  roughness: 0.3
})

// ─── Phone ──────────────────────────────────────────────────────────

export const PHONE_BODY_MAT = new THREE.MeshPhysicalMaterial({
  color: '#1a1a1a',
  roughness: 0.15,
  metalness: 0.7,
  clearcoat: 0.5,
  clearcoatRoughness: 0.1
})

// ─── Laptop ─────────────────────────────────────────────────────────

export const LAPTOP_BODY_MAT = new THREE.MeshPhysicalMaterial({
  color: '#2d2d2d',
  roughness: 0.2,
  metalness: 0.6,
  clearcoat: 0.4,
  clearcoatRoughness: 0.15
})

// ─── Bookshelf ──────────────────────────────────────────────────────

export const BOOKSHELF_BACK_MAT = new THREE.MeshPhysicalMaterial({
  color: '#7a5f42',
  roughness: 0.5
})
export const GLOBE_MAT = new THREE.MeshPhysicalMaterial({
  color: '#5b9bd5',
  roughness: 0.2,
  metalness: 0.3
})

// ─── Whiteboard ─────────────────────────────────────────────────────

export const WHITEBOARD_SURFACE_MAT = new THREE.MeshPhysicalMaterial({
  color: '#f8f8f8',
  roughness: 0.3
})
export const WHITEBOARD_FRAME_MAT = new THREE.MeshPhysicalMaterial({
  color: '#8b7355',
  roughness: 0.5,
  metalness: 0.2
})

// ─── WallPainting ───────────────────────────────────────────────────

export const PAINTING_FRAME_MAT = new THREE.MeshPhysicalMaterial({
  color: '#5a4a3a',
  roughness: 0.5,
  metalness: 0.3
})

// ─── Rug ────────────────────────────────────────────────────────────

export const RUG_MAT = new THREE.MeshPhysicalMaterial({
  color: '#8b6b5a',
  roughness: 0.95
})

// ─── PottedPlant ────────────────────────────────────────────────────

export const TERRACOTTA_MAT = new THREE.MeshPhysicalMaterial({
  color: '#c0713a',
  roughness: 0.7
})
export const SOIL_MAT = new THREE.MeshPhysicalMaterial({
  color: '#5a3e2b',
  roughness: 0.9
})
export const CACTUS_GREEN_MAT = new THREE.MeshPhysicalMaterial({
  color: '#2d6e1e',
  roughness: 0.7
})
export const CERAMIC_POT_MAT = new THREE.MeshPhysicalMaterial({
  color: '#d4c4a8',
  roughness: 0.5
})
export const SUCCULENT_LEAF_MAT = new THREE.MeshPhysicalMaterial({
  color: '#6aaa5e',
  roughness: 0.6
})
export const SUCCULENT_CENTER_MAT = new THREE.MeshPhysicalMaterial({
  color: '#7bc46e',
  roughness: 0.5
})
export const PLANT_STEM_MAT = new THREE.MeshPhysicalMaterial({
  color: '#2d5016',
  roughness: 0.8
})
export const LEAF_CLUSTER_A_MAT = new THREE.MeshPhysicalMaterial({
  color: '#4a8c2a',
  roughness: 0.7
})
export const LEAF_CLUSTER_B_MAT = new THREE.MeshPhysicalMaterial({
  color: '#3d7a1f',
  roughness: 0.7
})
export const LEAF_CLUSTER_C_MAT = new THREE.MeshPhysicalMaterial({
  color: '#55a832',
  roughness: 0.7
})

// ─── SideTable ──────────────────────────────────────────────────────

export const SIDE_TABLE_TOP_MAT = new THREE.MeshPhysicalMaterial({
  color: '#e8ddd0',
  roughness: 0.5
})

// ─── CeilingDetails ─────────────────────────────────────────────────

export const VENT_MAT = new THREE.MeshPhysicalMaterial({
  color: '#ddd',
  roughness: 0.4,
  metalness: 0.3
})
export const VENT_SLAT_MAT = new THREE.MeshPhysicalMaterial({
  color: '#ccc',
  roughness: 0.4
})
export const DETECTOR_MAT = new THREE.MeshPhysicalMaterial({
  color: '#f5f5f5',
  roughness: 0.3
})
export const LED_RED_MAT = new THREE.MeshPhysicalMaterial({
  emissive: '#ff0000',
  emissiveIntensity: 0.5,
  color: '#ff0000'
})

// ─── OfficeRoom Main Scene ──────────────────────────────────────────

export const BASEBOARD_MAT = new THREE.MeshPhysicalMaterial({
  color: '#f0ebe5',
  roughness: 0.5
})
export const CEILING_MAT = new THREE.MeshPhysicalMaterial({
  color: '#f5f0eb',
  roughness: 0.85
})

// ─── Monitor ────────────────────────────────────────────────────────

export const MONITOR_BODY_MAT = new THREE.MeshPhysicalMaterial({
  color: '#2d2d2d',
  roughness: 0.3,
  metalness: 0.4
})

// ─── Light Fixture ──────────────────────────────────────────────────

export const LIGHT_FIXTURE_MAT = new THREE.MeshPhysicalMaterial({
  color: '#ddd',
  emissive: '#ffeedd',
  emissiveIntensity: 0.5,
  roughness: 0.3,
  metalness: 0.2
})
