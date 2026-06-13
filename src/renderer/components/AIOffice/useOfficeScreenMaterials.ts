/**
 * useOfficeScreenMaterials — creates per-instance screen materials with
 * animated emissive intensity driven by useFrame.
 */
import { useMemo } from 'react'
import * as THREE from 'three'

export function useOfficeScreenMaterials() {
  const monitorScreenMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#1a1a2e',
        emissive: '#4361ee',
        emissiveIntensity: 0.3,
        roughness: 0.1
      }),
    []
  )

  const laptopScreenMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#1a1a2e',
        emissive: '#4466cc',
        emissiveIntensity: 0.2,
        roughness: 0.1
      }),
    []
  )

  const phoneScreenMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#111',
        emissive: '#3355aa',
        emissiveIntensity: 0.15,
        roughness: 0.1
      }),
    []
  )

  return { monitorScreenMat, laptopScreenMat, phoneScreenMat }
}
