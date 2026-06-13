/** Glass cup (replaces coffee mug) */
import { COFFEE_LIQUID_MAT, GLASS_MAT } from '../office-materials'

export function GlassCup({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh castShadow material={GLASS_MAT}>
        <cylinderGeometry args={[0.04, 0.035, 0.1, 12]} />
      </mesh>
      {/* Liquid inside */}
      <mesh position={[0, -0.01, 0]} material={COFFEE_LIQUID_MAT}>
        <cylinderGeometry args={[0.035, 0.03, 0.06, 12]} />
      </mesh>
    </group>
  )
}
