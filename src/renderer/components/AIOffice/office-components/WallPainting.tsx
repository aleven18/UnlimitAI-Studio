/** Wall painting with frame and procedural abstract art canvas */
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'

import { PAINTING_FRAME_MAT } from '../office-materials'
import { createAbstractArtTexture } from '../SharedTextures'

export function WallPainting({
  position,
  rotation
}: {
  position: [number, number, number]
  rotation?: [number, number, number]
}) {
  const artTex = useMemo(() => createAbstractArtTexture(), [])
  const canvasMat = useMemo(() => new THREE.MeshPhysicalMaterial({ map: artTex, roughness: 0.6 }), [artTex])

  useEffect(() => {
    const m = canvasMat
    const t = artTex
    return () => {
      m.dispose()
      t.dispose()
    }
  }, [canvasMat, artTex])

  return (
    <group position={position} rotation={rotation}>
      {/* Frame */}
      <mesh castShadow material={PAINTING_FRAME_MAT}>
        <boxGeometry args={[0.65, 0.5, 0.03]} />
      </mesh>
      {/* Canvas — procedural abstract art */}
      <mesh position={[0, 0, 0.016]} material={canvasMat}>
        <planeGeometry args={[0.55, 0.4]} />
      </mesh>
    </group>
  )
}
