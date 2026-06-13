import type { RefObject } from 'react'
import type * as THREE from 'three'

import type { AvatarMaterials, Side, StyleConfig } from './types'

interface AvatarArmProps {
  side: Side
  upperArmRef: RefObject<THREE.Group | null>
  lowerArmRef: RefObject<THREE.Group | null>
  cfg: StyleConfig
  mats: AvatarMaterials
  /** X position of the shoulder joint */
  shoulderX: number
  /** Y position of the shoulder joint */
  shoulderY: number
}

/**
 * Single arm sub-component: upper arm capsule + elbow sphere + lower arm capsule + hand (palm + thumb).
 * The thumb offset direction flips based on `side`.
 */
export default function AvatarArm({ side, cfg, mats, shoulderX, shoulderY, upperArmRef, lowerArmRef }: AvatarArmProps) {
  const thumbSign = side === 'left' ? -1 : 1
  const thumbRotZ = side === 'left' ? 0.4 : -0.4

  return (
    <>
      {/* Shoulder joint sphere */}
      <mesh position={[shoulderX, shoulderY, 0]} material={mats.shirt}>
        <sphereGeometry args={[cfg.armRadius * 1.15, 12, 12]} />
      </mesh>
      {/* Upper arm group (pivots at shoulder) */}
      <group ref={upperArmRef} position={[shoulderX, shoulderY, 0]}>
        <mesh position={[0, -cfg.upperArmLen / 2, 0]} material={mats.shirt}>
          <capsuleGeometry args={[cfg.armRadius, cfg.upperArmLen * 0.7, 4, 8]} />
        </mesh>
        {/* Elbow joint */}
        <mesh position={[0, -cfg.upperArmLen, 0]} material={mats.shirt}>
          <sphereGeometry args={[cfg.armRadius * 1.05, 8, 8]} />
        </mesh>
        {/* Lower arm + hand */}
        <group ref={lowerArmRef} position={[0, -cfg.upperArmLen, 0]}>
          <mesh position={[0, -cfg.lowerArmLen / 2, 0]} material={mats.skin}>
            <capsuleGeometry args={[cfg.armRadius * 0.9, cfg.lowerArmLen * 0.7, 4, 8]} />
          </mesh>
          {/* Hand: palm + thumb */}
          <group position={[0, -cfg.lowerArmLen, 0]}>
            <mesh material={mats.skin}>
              <boxGeometry args={[cfg.handSize, cfg.handSize * 0.8, cfg.handSize * 0.5]} />
            </mesh>
            <mesh
              position={[thumbSign * cfg.handSize * 0.6, -cfg.handSize * 0.1, 0]}
              rotation={[0, 0, thumbRotZ]}
              material={mats.skin}>
              <capsuleGeometry args={[cfg.thumbRadius, cfg.handSize * 0.4, 4, 8]} />
            </mesh>
          </group>
        </group>
      </group>
    </>
  )
}
