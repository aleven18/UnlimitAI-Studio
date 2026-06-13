/** Multi-tier bookshelf with books and small ornaments */
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'

import { BOOK_INST_GEO } from '../office-geometries'
import { BOOK_INST_MAT, BOOKSHELF_BACK_MAT, BOOKSHELF_WOOD_MAT, GLOBE_MAT } from '../office-materials'

const SHELF_HEIGHTS = [0, 0.45, 0.9]
const BOOKS_PER_SHELF = [
  [
    { x: -0.35, h: 0.28, color: '#c0392b' },
    { x: -0.2, h: 0.32, color: '#2980b9' },
    { x: -0.05, h: 0.24, color: '#27ae60' },
    { x: 0.1, h: 0.3, color: '#e67e22' },
    { x: 0.25, h: 0.26, color: '#8e44ad' },
    { x: 0.4, h: 0.22, color: '#16a085' }
  ],
  [
    { x: -0.35, h: 0.22, color: '#d35400' },
    { x: -0.18, h: 0.3, color: '#2c3e50' },
    { x: 0.0, h: 0.28, color: '#7f8c8d' },
    { x: 0.18, h: 0.25, color: '#c0392b' },
    { x: 0.35, h: 0.32, color: '#1abc9c' }
  ],
  [
    { x: -0.3, h: 0.2, color: '#9b59b6' },
    { x: -0.1, h: 0.26, color: '#3498db' },
    { x: 0.1, h: 0.3, color: '#e74c3c' },
    { x: 0.3, h: 0.24, color: '#f39c12' }
  ]
]

export function Bookshelf({ position }: { position: [number, number, number] }) {
  /** All books merged into a single InstancedMesh (unit-height geometry, Y-scaled per instance) */
  const bookInstances = useMemo(() => {
    const totalCount = BOOKS_PER_SHELF.reduce((sum, s) => sum + s.length, 0)
    const mesh = new THREE.InstancedMesh(BOOK_INST_GEO, BOOK_INST_MAT, totalCount)
    mesh.castShadow = true
    mesh.frustumCulled = false
    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const s = new THREE.Vector3()
    const c = new THREE.Color()
    let idx = 0
    BOOKS_PER_SHELF.forEach((shelfBooks, si) => {
      shelfBooks.forEach((book) => {
        const y = SHELF_HEIGHTS[si]
        s.set(1, book.h, 1)
        m.compose(new THREE.Vector3(book.x, y + book.h / 2 + 0.02, 0), q, s)
        mesh.setMatrixAt(idx, m)
        mesh.setColorAt(idx, c.set(book.color))
        idx++
      })
    })
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    return mesh
  }, [])

  useEffect(() => {
    const bi = bookInstances
    return () => {
      bi.dispose()
    }
  }, [bookInstances])

  return (
    <group position={position}>
      {/* Side panels */}
      <mesh position={[-0.52, 0.45, 0]} castShadow material={BOOKSHELF_WOOD_MAT}>
        <boxGeometry args={[0.04, 1.0, 0.3]} />
      </mesh>
      <mesh position={[0.52, 0.45, 0]} castShadow material={BOOKSHELF_WOOD_MAT}>
        <boxGeometry args={[0.04, 1.0, 0.3]} />
      </mesh>
      {/* Back panel */}
      <mesh position={[0, 0.45, -0.14]} castShadow material={BOOKSHELF_BACK_MAT}>
        <boxGeometry args={[1.04, 1.0, 0.02]} />
      </mesh>
      {SHELF_HEIGHTS.map((y, si) => (
        <mesh key={si} position={[0, y, 0]} castShadow receiveShadow material={BOOKSHELF_WOOD_MAT}>
          <boxGeometry args={[1.0, 0.03, 0.28]} />
        </mesh>
      ))}
      {/* All books — single InstancedMesh with per-instance color and Y-scale */}
      <primitive object={bookInstances} />
      {/* Small ornament on middle shelf — a tiny globe */}
      <mesh position={[0.45, 0.55, 0.05]} castShadow material={GLOBE_MAT}>
        <sphereGeometry args={[0.04, 10, 10]} />
      </mesh>
    </group>
  )
}
