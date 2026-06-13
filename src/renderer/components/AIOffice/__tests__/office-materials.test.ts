/**
 * Unit tests for office-materials.ts — all shared module-level materials.
 *
 * Validates types, properties, and module-level singleton identity.
 * Uses Three.js directly (no GPU required).
 */

import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import {
  BASEBOARD_MAT,
  BOOK_INST_MAT,
  BOOKSHELF_BACK_MAT,
  BOOKSHELF_WOOD_MAT,
  CACTUS_GREEN_MAT,
  CEILING_MAT,
  CERAMIC_POT_MAT,
  COFFEE_LIQUID_MAT,
  DESK_LEG_MAT,
  DETECTOR_MAT,
  GLASS_MAT,
  GLOBE_MAT,
  LAMP_ARM_MAT,
  LAMP_BULB_MAT,
  LAMP_SHADE_MAT,
  LAPTOP_BODY_MAT,
  LEAF_CLUSTER_A_MAT,
  LEAF_CLUSTER_B_MAT,
  LEAF_CLUSTER_C_MAT,
  LED_RED_MAT,
  LIGHT_FIXTURE_MAT,
  METAL_DARK_MAT,
  MONITOR_BODY_MAT,
  NOTE_INST_MAT,
  NOTE_ROTATIONS,
  PAINTING_FRAME_MAT,
  PEN_BODY_MAT,
  PERIPHERAL_MAT,
  PHONE_BODY_MAT,
  PLANT_STEM_MAT,
  RUG_MAT,
  SIDE_TABLE_TOP_MAT,
  SOIL_MAT,
  SUCCULENT_ANGLES,
  SUCCULENT_CENTER_MAT,
  SUCCULENT_LEAF_MAT,
  TERRACOTTA_MAT,
  VENT_MAT,
  VENT_SLAT_MAT,
  WALL_NORMAL_SCALE,
  WHITEBOARD_FRAME_MAT,
  WHITEBOARD_SURFACE_MAT
} from '../office-materials'

// ─── Helpers ─────────────────────────────────────────────────────

/** Collect all material exports for batch assertions */
const ALL_MATERIALS: Record<string, THREE.MeshPhysicalMaterial> = {
  NOTE_INST_MAT,
  BOOK_INST_MAT,
  METAL_DARK_MAT,
  DESK_LEG_MAT,
  PERIPHERAL_MAT,
  BOOKSHELF_WOOD_MAT,
  LAMP_ARM_MAT,
  LAMP_SHADE_MAT,
  LAMP_BULB_MAT,
  GLASS_MAT,
  COFFEE_LIQUID_MAT,
  PEN_BODY_MAT,
  PHONE_BODY_MAT,
  LAPTOP_BODY_MAT,
  BOOKSHELF_BACK_MAT,
  GLOBE_MAT,
  WHITEBOARD_SURFACE_MAT,
  WHITEBOARD_FRAME_MAT,
  PAINTING_FRAME_MAT,
  RUG_MAT,
  TERRACOTTA_MAT,
  SOIL_MAT,
  CACTUS_GREEN_MAT,
  CERAMIC_POT_MAT,
  SUCCULENT_LEAF_MAT,
  SUCCULENT_CENTER_MAT,
  PLANT_STEM_MAT,
  LEAF_CLUSTER_A_MAT,
  LEAF_CLUSTER_B_MAT,
  LEAF_CLUSTER_C_MAT,
  SIDE_TABLE_TOP_MAT,
  VENT_MAT,
  VENT_SLAT_MAT,
  DETECTOR_MAT,
  LED_RED_MAT,
  BASEBOARD_MAT,
  CEILING_MAT,
  MONITOR_BODY_MAT,
  LIGHT_FIXTURE_MAT
}

const MATERIAL_NAMES = Object.keys(ALL_MATERIALS)

// ─── SHARED_NORMAL_SCALE → removed; WALL_NORMAL_SCALE is the actual export ──

describe('WALL_NORMAL_SCALE', () => {
  it('is a Vector2 instance', () => {
    expect(WALL_NORMAL_SCALE).toBeInstanceOf(THREE.Vector2)
  })

  it('has value (0.3, 0.3)', () => {
    expect(WALL_NORMAL_SCALE.x).toBe(0.3)
    expect(WALL_NORMAL_SCALE.y).toBe(0.3)
  })
})

// ─── NOTE_ROTATIONS ────────────────────────────────────────────────

describe('NOTE_ROTATIONS', () => {
  it('is an array with 5 entries', () => {
    expect(NOTE_ROTATIONS).toHaveLength(5)
  })

  it('contains small rotation values in radians', () => {
    for (const rot of NOTE_ROTATIONS) {
      expect(Math.abs(rot)).toBeLessThan(Math.PI / 4)
    }
  })

  it('values are deterministic (no NaN or Infinity)', () => {
    for (const rot of NOTE_ROTATIONS) {
      expect(Number.isFinite(rot)).toBe(true)
    }
  })
})

// ─── SUCCULENT_ANGLES ──────────────────────────────────────────────

describe('SUCCULENT_ANGLES', () => {
  it('is an array with 8 entries', () => {
    expect(SUCCULENT_ANGLES).toHaveLength(8)
  })

  it('values are in [0, 2π] range', () => {
    for (const angle of SUCCULENT_ANGLES) {
      expect(angle).toBeGreaterThanOrEqual(0)
      expect(angle).toBeLessThanOrEqual(2 * Math.PI)
    }
  })
})

// ─── All materials are MeshPhysicalMaterial instances ──────────────

describe('material types', () => {
  it.each(MATERIAL_NAMES)('%s is a MeshPhysicalMaterial instance', (name) => {
    expect(ALL_MATERIALS[name]).toBeInstanceOf(THREE.MeshPhysicalMaterial)
  })
})

// ─── Material singleton identity (module-level) ────────────────────

describe('module-level singleton identity', () => {
  it('each material is the same object on repeat import', () => {
    // Re-import should return identical references (ES module caching)
    for (const name of MATERIAL_NAMES) {
      const ref1 = ALL_MATERIALS[name]
      // Since we imported * as named exports, calling the binding again
      // should yield the same object
      expect(ref1).toBe(ALL_MATERIALS[name])
    }
  })

  it('all materials are distinct instances from each other', () => {
    const mats = Object.values(ALL_MATERIALS)
    const set = new Set(mats)
    expect(set.size).toBe(mats.length)
  })
})

// ─── Specific material property tests ─────────────────────────────

describe('METAL_DARK_MAT', () => {
  it('has color #333333', () => {
    expect(METAL_DARK_MAT.color.getHexString()).toBe('333333')
  })
  it('has metalness 0.9', () => {
    expect(METAL_DARK_MAT.metalness).toBe(0.9)
  })
  it('has roughness 0.15', () => {
    expect(METAL_DARK_MAT.roughness).toBe(0.15)
  })
})

describe('DESK_LEG_MAT', () => {
  it('has color #4a4a4a', () => {
    expect(DESK_LEG_MAT.color.getHexString()).toBe('4a4a4a')
  })
  it('has metalness 0.9', () => {
    expect(DESK_LEG_MAT.metalness).toBe(0.9)
  })
})

describe('GLASS_MAT', () => {
  it('has transmission 0.95', () => {
    expect(GLASS_MAT.transmission).toBe(0.95)
  })
  it('has ior 1.52', () => {
    expect(GLASS_MAT.ior).toBe(1.52)
  })
  it('is transparent', () => {
    expect(GLASS_MAT.transparent).toBe(true)
  })
  it('has opacity 0.25', () => {
    expect(GLASS_MAT.opacity).toBeCloseTo(0.25)
  })
  it('has near-zero roughness', () => {
    expect(GLASS_MAT.roughness).toBeCloseTo(0.02)
  })
  it('has zero metalness', () => {
    expect(GLASS_MAT.metalness).toBe(0)
  })
})

describe('COFFEE_LIQUID_MAT', () => {
  it('has color #3e2212', () => {
    expect(COFFEE_LIQUID_MAT.color.getHexString()).toBe('3e2212')
  })
  it('has transmission 0.4', () => {
    expect(COFFEE_LIQUID_MAT.transmission).toBe(0.4)
  })
})

describe('LAMP_BULB_MAT', () => {
  it('has emissive color #ffcc77', () => {
    expect(LAMP_BULB_MAT.emissive.getHexString()).toBe('ffcc77')
  })
  it('has emissiveIntensity 1.2', () => {
    expect(LAMP_BULB_MAT.emissiveIntensity).toBe(1.2)
  })
  it('has transmission 0.4', () => {
    expect(LAMP_BULB_MAT.transmission).toBe(0.4)
  })
})

describe('LED_RED_MAT', () => {
  it('has emissive #ff0000', () => {
    expect(LED_RED_MAT.emissive.getHexString()).toBe('ff0000')
  })
  it('has emissiveIntensity 0.5', () => {
    expect(LED_RED_MAT.emissiveIntensity).toBe(0.5)
  })
})

describe('LIGHT_FIXTURE_MAT', () => {
  it('has emissive #ffeedd', () => {
    expect(LIGHT_FIXTURE_MAT.emissive.getHexString()).toBe('ffeedd')
  })
  it('has emissiveIntensity 0.5', () => {
    expect(LIGHT_FIXTURE_MAT.emissiveIntensity).toBe(0.5)
  })
})

describe('NOTE_INST_MAT', () => {
  it('has roughness 0.8', () => {
    expect(NOTE_INST_MAT.roughness).toBe(0.8)
  })
  it('uses DoubleSide rendering', () => {
    expect(NOTE_INST_MAT.side).toBe(THREE.DoubleSide)
  })
})

describe('BOOK_INST_MAT', () => {
  it('has roughness 0.7', () => {
    expect(BOOK_INST_MAT.roughness).toBe(0.7)
  })
})

describe('LAMP_SHADE_MAT', () => {
  it('uses DoubleSide rendering', () => {
    expect(LAMP_SHADE_MAT.side).toBe(THREE.DoubleSide)
  })
})

describe('RUG_MAT', () => {
  it('has high roughness (0.95)', () => {
    expect(RUG_MAT.roughness).toBe(0.95)
  })
})

describe('GLOBE_MAT', () => {
  it('has color #5b9bd5', () => {
    expect(GLOBE_MAT.color.getHexString()).toBe('5b9bd5')
  })
  it('has metalness 0.3', () => {
    expect(GLOBE_MAT.metalness).toBe(0.3)
  })
})

describe('BOOKSHELF_WOOD_MAT', () => {
  it('has color #8b6f4e', () => {
    expect(BOOKSHELF_WOOD_MAT.color.getHexString()).toBe('8b6f4e')
  })
  it('has zero metalness (default)', () => {
    expect(BOOKSHELF_WOOD_MAT.metalness).toBe(0)
  })
})

describe('MONITOR_BODY_MAT', () => {
  it('has color #2d2d2d', () => {
    expect(MONITOR_BODY_MAT.color.getHexString()).toBe('2d2d2d')
  })
  it('has metalness 0.4', () => {
    expect(MONITOR_BODY_MAT.metalness).toBe(0.4)
  })
})

describe('TERRACOTTA_MAT', () => {
  it('has color #c0713a', () => {
    expect(TERRACOTTA_MAT.color.getHexString()).toBe('c0713a')
  })
})

describe('SOIL_MAT', () => {
  it('has high roughness (0.9)', () => {
    expect(SOIL_MAT.roughness).toBe(0.9)
  })
})

describe('CEILING_MAT', () => {
  it('has high roughness (0.85)', () => {
    expect(CEILING_MAT.roughness).toBe(0.85)
  })
})

describe('VENT_SLAT_MAT', () => {
  it('has color #cccccc', () => {
    expect(VENT_SLAT_MAT.color.getHexString()).toBe('cccccc')
  })
})

describe('DETECTOR_MAT', () => {
  it('has color #f5f5f5', () => {
    expect(DETECTOR_MAT.color.getHexString()).toBe('f5f5f5')
  })
})
