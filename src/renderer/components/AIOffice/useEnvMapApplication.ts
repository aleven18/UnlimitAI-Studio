/**
 * useEnvMapApplication — applies environment reflections to module-level
 * materials on mount, and clears them on unmount.
 */
import { useEffect } from 'react'
import type * as THREE from 'three'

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
} from './office-materials'

/** All materials that receive environment reflections */
const ENVMAP_MATERIALS: [THREE.MeshPhysicalMaterial, number][] = [
  [METAL_DARK_MAT, 0.4],
  [DESK_LEG_MAT, 0.4],
  [PERIPHERAL_MAT, 0.2],
  [LAMP_ARM_MAT, 0.4],
  [LAMP_BULB_MAT, 0.3],
  [GLASS_MAT, 0.5],
  [COFFEE_LIQUID_MAT, 0.3],
  [PEN_BODY_MAT, 0.3],
  [PHONE_BODY_MAT, 0.3],
  [LAPTOP_BODY_MAT, 0.2],
  [GLOBE_MAT, 0.2],
  [WHITEBOARD_FRAME_MAT, 0.15],
  [PAINTING_FRAME_MAT, 0.2],
  [MONITOR_BODY_MAT, 0.2],
  [LIGHT_FIXTURE_MAT, 0.2],
  [VENT_MAT, 0.2]
]

export function useEnvMapApplication(envMap: THREE.Texture, phoneScreenMat: THREE.MeshPhysicalMaterial) {
  useEffect(() => {
    const allMaterials: [THREE.MeshPhysicalMaterial, number][] = [...ENVMAP_MATERIALS, [phoneScreenMat, 0.2]]
    for (const [mat, intensity] of allMaterials) {
      mat.envMap = envMap
      mat.envMapIntensity = intensity
      mat.needsUpdate = true
    }
    return () => {
      for (const [mat] of allMaterials) {
        mat.envMap = null
        mat.needsUpdate = true
      }
    }
  }, [envMap, phoneScreenMat])
}
