/** Succulent leaf rosette — 8 leaves as single InstancedMesh */
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'

import { SUCCULENT_LEAF_GEO } from '../office-geometries'
import { SUCCULENT_ANGLES, SUCCULENT_LEAF_MAT } from '../office-materials'

export function SucculentLeaves() {
  const instances = useMemo(() => {
    const mesh = new THREE.InstancedMesh(SUCCULENT_LEAF_GEO, SUCCULENT_LEAF_MAT, SUCCULENT_ANGLES.length)
    mesh.castShadow = true
    mesh.frustumCulled = false
    const m = new THREE.Matrix4()
    SUCCULENT_ANGLES.forEach((angle, i) => {
      m.setPosition(Math.cos(angle) * 0.03, 0.18, Math.sin(angle) * 0.03)
      mesh.setMatrixAt(i, m)
    })
    mesh.instanceMatrix.needsUpdate = true
    return mesh
  }, [])

  useEffect(() => {
    const inst = instances
    return () => {
      inst.dispose()
    }
  }, [instances])

  return <primitive object={instances} />
}
