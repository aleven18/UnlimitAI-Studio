/** Open laptop on desk */
import type * as THREE from 'three'

import { LAPTOP_BODY_MAT } from '../office-materials'

export function Laptop({
  position,
  screenMaterial
}: {
  position: [number, number, number]
  screenMaterial: THREE.MeshPhysicalMaterial
}) {
  return (
    <group position={position}>
      {/* Base */}
      <mesh castShadow receiveShadow material={LAPTOP_BODY_MAT}>
        <boxGeometry args={[0.35, 0.015, 0.25]} />
      </mesh>
      {/* Screen (tilted open ~110 degrees) */}
      <group position={[0, 0.01, -0.12]} rotation={[-0.35, 0, 0]}>
        <mesh castShadow material={LAPTOP_BODY_MAT}>
          <boxGeometry args={[0.35, 0.22, 0.01]} />
        </mesh>
        {/* Display */}
        <mesh position={[0, 0, 0.006]} material={screenMaterial}>
          <planeGeometry args={[0.3, 0.18]} />
        </mesh>
      </group>
    </group>
  )
}
