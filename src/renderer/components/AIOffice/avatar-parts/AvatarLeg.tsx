import type { AvatarMaterials, Side, StyleConfig } from './types'

interface AvatarLegProps {
  side: Side
  cfg: StyleConfig
  mats: AvatarMaterials
  /** X position of the hip joint */
  hipX: number
  /** Y position of the hip joint */
  hipY: number
}

/**
 * Single leg sub-component: upper leg capsule + knee sphere + lower leg capsule + foot box.
 * Identical for left/right — only the hip X position differs.
 */
export default function AvatarLeg({ cfg, mats, hipX, hipY }: AvatarLegProps) {
  return (
    <group position={[hipX, hipY, 0]}>
      {/* Upper leg */}
      <mesh position={[0, -cfg.upperLegLen / 2, 0]} material={mats.pants}>
        <capsuleGeometry args={[cfg.legRadius, cfg.upperLegLen * 0.7, 4, 8]} />
      </mesh>
      {/* Knee joint */}
      <mesh position={[0, -cfg.upperLegLen, 0]} material={mats.pants}>
        <sphereGeometry args={[cfg.legRadius * 1.05, 8, 8]} />
      </mesh>
      {/* Lower leg */}
      <mesh position={[0, -cfg.upperLegLen - cfg.lowerLegLen / 2, 0]} material={mats.pants}>
        <capsuleGeometry args={[cfg.legRadius * 0.9, cfg.lowerLegLen * 0.7, 4, 8]} />
      </mesh>
      {/* Foot */}
      <mesh position={[0, -cfg.upperLegLen - cfg.lowerLegLen + 0.04, 0.05]} material={mats.shoe}>
        <boxGeometry args={[cfg.legRadius * 3, 0.08, cfg.legRadius * 4]} />
      </mesh>
    </group>
  )
}
