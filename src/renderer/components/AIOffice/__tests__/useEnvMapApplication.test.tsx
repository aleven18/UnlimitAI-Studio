/**
 * Tests for useEnvMapApplication hook.
 *
 * Validates envMap assignment, intensity setting, and cleanup on unmount.
 * Uses Three.js directly and renderHook from @testing-library/react.
 */

import { renderHook } from '@testing-library/react'
import * as THREE from 'three'
import { afterEach, describe, expect, it } from 'vitest'

import {
  COFFEE_LIQUID_MAT,
  DESK_LEG_MAT,
  GLASS_MAT,
  GLOBE_MAT,
  LAMP_ARM_MAT,
  LAMP_BULB_MAT,
  LAPTOP_BODY_MAT,
  LIGHT_FIXTURE_MAT,
  METAL_DARK_MAT,
  MONITOR_BODY_MAT,
  PAINTING_FRAME_MAT,
  PEN_BODY_MAT,
  PERIPHERAL_MAT,
  PHONE_BODY_MAT,
  VENT_MAT,
  WHITEBOARD_FRAME_MAT
} from '../office-materials'
import { useEnvMapApplication } from '../useEnvMapApplication'

// ─── Helpers ─────────────────────────────────────────────────────

/** All materials that the hook's internal ENVMAP_MATERIALS references */
const ENVMAP_MATS = [
  METAL_DARK_MAT,
  DESK_LEG_MAT,
  PERIPHERAL_MAT,
  LAMP_ARM_MAT,
  LAMP_BULB_MAT,
  GLASS_MAT,
  COFFEE_LIQUID_MAT,
  PEN_BODY_MAT,
  PHONE_BODY_MAT,
  LAPTOP_BODY_MAT,
  GLOBE_MAT,
  WHITEBOARD_FRAME_MAT,
  PAINTING_FRAME_MAT,
  MONITOR_BODY_MAT,
  LIGHT_FIXTURE_MAT,
  VENT_MAT
]

// ─── Tests ────────────────────────────────────────────────────────

describe('useEnvMapApplication', () => {
  afterEach(() => {
    // Reset envMap on all materials after each test to avoid cross-test leakage
    for (const mat of ENVMAP_MATS) {
      mat.envMap = null
      mat.envMapIntensity = 0
      mat.needsUpdate = false
    }
  })

  it('sets envMap on all ENVMAP_MATERIALS + phoneScreenMat', () => {
    const envMap = new THREE.Texture()
    const phoneScreenMat = new THREE.MeshPhysicalMaterial()

    renderHook(() => useEnvMapApplication(envMap, phoneScreenMat))

    // All ENVMAP_MATERIALS should have envMap set
    for (const mat of ENVMAP_MATS) {
      expect(mat.envMap).toBe(envMap)
    }
    // phoneScreenMat should also have envMap
    expect(phoneScreenMat.envMap).toBe(envMap)
  })

  it('sets correct envMapIntensity for each material', () => {
    const envMap = new THREE.Texture()
    const phoneScreenMat = new THREE.MeshPhysicalMaterial()

    renderHook(() => useEnvMapApplication(envMap, phoneScreenMat))

    // Expected intensities from the source code
    const expectedIntensities: Record<string, number> = {
      METAL_DARK_MAT: 0.4,
      DESK_LEG_MAT: 0.4,
      PERIPHERAL_MAT: 0.2,
      LAMP_ARM_MAT: 0.4,
      LAMP_BULB_MAT: 0.3,
      GLASS_MAT: 0.5,
      COFFEE_LIQUID_MAT: 0.3,
      PEN_BODY_MAT: 0.3,
      PHONE_BODY_MAT: 0.3,
      LAPTOP_BODY_MAT: 0.2,
      GLOBE_MAT: 0.2,
      WHITEBOARD_FRAME_MAT: 0.15,
      PAINTING_FRAME_MAT: 0.2,
      MONITOR_BODY_MAT: 0.2,
      LIGHT_FIXTURE_MAT: 0.2,
      VENT_MAT: 0.2
    }

    const matByName: Record<string, THREE.MeshPhysicalMaterial> = {
      METAL_DARK_MAT,
      DESK_LEG_MAT,
      PERIPHERAL_MAT,
      LAMP_ARM_MAT,
      LAMP_BULB_MAT,
      GLASS_MAT,
      COFFEE_LIQUID_MAT,
      PEN_BODY_MAT,
      PHONE_BODY_MAT,
      LAPTOP_BODY_MAT,
      GLOBE_MAT,
      WHITEBOARD_FRAME_MAT,
      PAINTING_FRAME_MAT,
      MONITOR_BODY_MAT,
      LIGHT_FIXTURE_MAT,
      VENT_MAT
    }

    for (const [name, expected] of Object.entries(expectedIntensities)) {
      expect(matByName[name].envMapIntensity).toBe(expected)
    }

    // phoneScreenMat always gets 0.2
    expect(phoneScreenMat.envMapIntensity).toBe(0.2)
  })

  it('cleanup clears envMap on all materials', () => {
    const envMap = new THREE.Texture()
    const phoneScreenMat = new THREE.MeshPhysicalMaterial()

    const { unmount } = renderHook(() => useEnvMapApplication(envMap, phoneScreenMat))

    // Confirm envMap was set before unmount
    expect(METAL_DARK_MAT.envMap).toBe(envMap)

    unmount()

    // After unmount, envMap should be cleared
    for (const mat of ENVMAP_MATS) {
      expect(mat.envMap).toBeNull()
    }
    expect(phoneScreenMat.envMap).toBeNull()
  })

  it('re-renders with same envMap keep envMap set', () => {
    const envMap = new THREE.Texture()
    const phoneScreenMat = new THREE.MeshPhysicalMaterial()

    const { rerender, unmount } = renderHook(
      ({ envMap, phoneScreenMat }) => useEnvMapApplication(envMap, phoneScreenMat),
      { initialProps: { envMap, phoneScreenMat } }
    )

    // Rerender with same props
    rerender({ envMap, phoneScreenMat })

    expect(METAL_DARK_MAT.envMap).toBe(envMap)

    unmount()
  })

  it('re-renders with different envMap updates materials', () => {
    const envMap1 = new THREE.Texture()
    const envMap2 = new THREE.Texture()
    const phoneScreenMat = new THREE.MeshPhysicalMaterial()

    const { rerender, unmount } = renderHook(
      ({ envMap, phoneScreenMat }) => useEnvMapApplication(envMap, phoneScreenMat),
      { initialProps: { envMap: envMap1, phoneScreenMat } }
    )

    expect(METAL_DARK_MAT.envMap).toBe(envMap1)

    rerender({ envMap: envMap2, phoneScreenMat })

    expect(METAL_DARK_MAT.envMap).toBe(envMap2)

    unmount()
  })

  it('re-renders with different phoneScreenMat updates envMap on new mat', () => {
    const envMap = new THREE.Texture()
    const phoneScreenMat1 = new THREE.MeshPhysicalMaterial()
    const phoneScreenMat2 = new THREE.MeshPhysicalMaterial()

    const { rerender, unmount } = renderHook(
      ({ envMap, phoneScreenMat }) => useEnvMapApplication(envMap, phoneScreenMat),
      { initialProps: { envMap, phoneScreenMat: phoneScreenMat1 } }
    )

    expect(phoneScreenMat1.envMap).toBe(envMap)

    rerender({ envMap, phoneScreenMat: phoneScreenMat2 })

    // New phoneScreenMat gets envMap
    expect(phoneScreenMat2.envMap).toBe(envMap)
    expect(phoneScreenMat2.envMapIntensity).toBe(0.2)

    unmount()

    // Cleanup only clears the latest phoneScreenMat
    expect(phoneScreenMat2.envMap).toBeNull()
  })
})
