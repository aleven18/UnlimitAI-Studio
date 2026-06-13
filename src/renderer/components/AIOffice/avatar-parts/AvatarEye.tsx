import type { RefObject } from 'react'
import type * as THREE from 'three'

import type { AvatarMaterials, Side, StyleConfig } from './types'

interface AvatarEyeProps {
  side: Side
  irisRef: RefObject<THREE.Mesh | null>
  eyelidRef: RefObject<THREE.Mesh | null>
  eyebrowRef: RefObject<THREE.Group | null>
  cfg: StyleConfig
  mats: AvatarMaterials
  /** X position of the eye group (negative for left, positive for right) */
  posX: number
  /** Y position relative to head center */
  posY: number
  /** Z position relative to head center */
  posZ: number
  /** Y position for the eyebrow */
  eyebrowY: number
}

/**
 * Single eye + eyebrow sub-component: sclera + iris + pupil + highlight + eyelid + eyebrow.
 * Renders identically for left/right — only the position and refs differ.
 */
export default function AvatarEye({
  cfg,
  mats,
  posX,
  posY,
  posZ,
  irisRef,
  eyelidRef,
  eyebrowRef,
  eyebrowY
}: AvatarEyeProps) {
  return (
    <>
      <group position={[posX, posY, posZ]}>
        {/* Sclera (white) */}
        <mesh material={mats.eyeWhite}>
          <sphereGeometry args={[cfg.eyeRadius, 16, 16]} />
        </mesh>
        {/* Iris */}
        <mesh ref={irisRef} position={[0, 0, cfg.eyeRadius * 0.65]} material={mats.iris}>
          <sphereGeometry args={[cfg.irisRadius, 16, 16]} />
        </mesh>
        {/* Pupil */}
        <mesh position={[0, 0, cfg.eyeRadius * 0.85]} material={mats.pupil}>
          <sphereGeometry args={[cfg.irisRadius * 0.5, 12, 12]} />
        </mesh>
        {/* Specular highlight */}
        <mesh position={[cfg.eyeRadius * 0.2, cfg.eyeRadius * 0.25, cfg.eyeRadius * 0.9]} material={mats.eyeHighlight}>
          <sphereGeometry args={[cfg.irisRadius * 0.2, 8, 8]} />
        </mesh>
        {/* Eyelid (skin-colored, scales for blink) */}
        <mesh
          ref={eyelidRef}
          position={[0, cfg.eyeRadius * 0.3, cfg.eyeRadius * 0.2]}
          scale={[1.3, 0, 0.6]}
          material={mats.eyelid}>
          <sphereGeometry args={[cfg.eyeRadius, 12, 12]} />
        </mesh>
      </group>
      {/* Eyebrow */}
      <group ref={eyebrowRef} position={[posX, eyebrowY, posZ + 0.005]}>
        <mesh material={mats.eyebrow}>
          <boxGeometry args={[cfg.eyeRadius * 2.2, 0.012, 0.015]} />
        </mesh>
      </group>
    </>
  )
}
