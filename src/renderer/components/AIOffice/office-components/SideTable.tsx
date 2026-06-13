/** Second desk or sofa area */
import { METAL_DARK_MAT, SIDE_TABLE_TOP_MAT } from '../office-materials'
import { GlassCup } from './GlassCup'

export function SideTable({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.3, 0]} castShadow receiveShadow material={SIDE_TABLE_TOP_MAT}>
        <cylinderGeometry args={[0.3, 0.3, 0.03, 16]} />
      </mesh>
      <mesh position={[0, 0.15, 0]} castShadow material={METAL_DARK_MAT}>
        <cylinderGeometry args={[0.03, 0.03, 0.55, 8]} />
      </mesh>
      <mesh position={[0, 0.0, 0]} castShadow material={METAL_DARK_MAT}>
        <cylinderGeometry args={[0.25, 0.25, 0.02, 16]} />
      </mesh>
      {/* Mug on side table */}
      <GlassCup position={[0.1, 0.33, 0.05]} />
    </group>
  )
}
