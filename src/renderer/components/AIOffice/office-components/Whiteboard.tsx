/** Whiteboard / notice board on wall */
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'

import { NOTE_INST_GEO } from '../office-geometries'
import { NOTE_INST_MAT, NOTE_ROTATIONS, WHITEBOARD_FRAME_MAT, WHITEBOARD_SURFACE_MAT } from '../office-materials'

export function Whiteboard({
  position,
  rotation
}: {
  position: [number, number, number]
  rotation?: [number, number, number]
}) {
  /** Sticky notes merged into a single InstancedMesh with per-instance color */
  const stickyNoteInstances = useMemo(() => {
    const mesh = new THREE.InstancedMesh(NOTE_INST_GEO, NOTE_INST_MAT, 5)
    mesh.frustumCulled = false
    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const s = new THREE.Vector3(1, 1, 1)
    const c = new THREE.Color()
    const noteData: { pos: [number, number, number]; color: string }[] = [
      { pos: [-0.25, 0.12, 0.015], color: '#f1c40f' },
      { pos: [-0.05, 0.1, 0.015], color: '#e74c3c' },
      { pos: [0.18, 0.14, 0.015], color: '#2ecc71' },
      { pos: [-0.15, -0.1, 0.015], color: '#3498db' },
      { pos: [0.1, -0.08, 0.015], color: '#9b59b6' }
    ]
    noteData.forEach((note, i) => {
      q.setFromEuler(new THREE.Euler(0, 0, NOTE_ROTATIONS[i] ?? 0))
      m.compose(new THREE.Vector3(...note.pos), q, s)
      mesh.setMatrixAt(i, m)
      mesh.setColorAt(i, c.set(note.color))
    })
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    return mesh
  }, [])

  useEffect(() => {
    const sni = stickyNoteInstances
    return () => {
      sni.dispose()
    }
  }, [stickyNoteInstances])

  return (
    <group position={position} rotation={rotation}>
      {/* Board */}
      <mesh castShadow material={WHITEBOARD_SURFACE_MAT}>
        <boxGeometry args={[0.9, 0.6, 0.02]} />
      </mesh>
      {/* Frame */}
      <mesh position={[0, 0, 0.005]} material={WHITEBOARD_FRAME_MAT}>
        <boxGeometry args={[0.94, 0.64, 0.01]} />
      </mesh>
      {/* Sticky notes — single InstancedMesh with per-instance color and rotation */}
      <primitive object={stickyNoteInstances} />
    </group>
  )
}
