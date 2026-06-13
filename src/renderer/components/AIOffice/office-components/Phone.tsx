/** Phone leaning on stand */
import type * as THREE from 'three'

import { PHONE_BODY_MAT } from '../office-materials'

export function Phone({
  position,
  screenMaterial
}: {
  position: [number, number, number]
  screenMaterial: THREE.MeshPhysicalMaterial
}) {
  return (
    <group position={position} rotation={[0.3, 0.2, 0]}>
      <mesh castShadow material={PHONE_BODY_MAT}>
        <boxGeometry args={[0.07, 0.14, 0.006]} />
      </mesh>
      {/* Screen */}
      <mesh position={[0, 0, 0.004]} material={screenMaterial}>
        <planeGeometry args={[0.06, 0.12]} />
      </mesh>
    </group>
  )
}
