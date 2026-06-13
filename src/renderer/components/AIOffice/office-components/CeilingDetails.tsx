/** Ceiling vent and smoke detector detail */
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'

import { VENT_SLAT_GEO } from '../office-geometries'
import { DETECTOR_MAT, LED_RED_MAT, VENT_MAT, VENT_SLAT_MAT } from '../office-materials'

export function CeilingDetails({ position }: { position: [number, number, number] }) {
  /** Vent slats merged into a single InstancedMesh */
  const ventSlatInstances = useMemo(() => {
    const mesh = new THREE.InstancedMesh(VENT_SLAT_GEO, VENT_SLAT_MAT, 4)
    mesh.frustumCulled = false
    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0))
    const s = new THREE.Vector3(1, 1, 1)
    const xPositions = [-0.12, -0.04, 0.04, 0.12]
    xPositions.forEach((x, i) => {
      m.compose(new THREE.Vector3(x, -0.005, 0), q, s)
      mesh.setMatrixAt(i, m)
    })
    mesh.instanceMatrix.needsUpdate = true
    return mesh
  }, [])

  useEffect(() => {
    const vsi = ventSlatInstances
    return () => {
      vsi.dispose()
    }
  }, [ventSlatInstances])

  return (
    <group position={position}>
      {/* AC vent */}
      <mesh rotation={[Math.PI / 2, 0, 0]} material={VENT_MAT}>
        <boxGeometry args={[0.4, 0.02, 0.15]} />
      </mesh>
      {/* Vent slats — single InstancedMesh (4 instances) */}
      <primitive object={ventSlatInstances} />
      {/* Smoke detector */}
      <mesh position={[0, 0.03, 0.25]} material={DETECTOR_MAT}>
        <cylinderGeometry args={[0.04, 0.04, 0.03, 10]} />
      </mesh>
      {/* Detector LED */}
      <mesh position={[0, 0.045, 0.25]} material={LED_RED_MAT}>
        <sphereGeometry args={[0.005, 6, 6]} />
      </mesh>
    </group>
  )
}
