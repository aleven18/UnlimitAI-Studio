/** Desk lamp with toggle-able light */
import { LAMP_ARM_MAT, LAMP_BULB_MAT, LAMP_SHADE_MAT, METAL_DARK_MAT } from '../office-materials'

export function DeskLamp({
  position,
  shadowMapSize,
  lampOn = true
}: {
  position: [number, number, number]
  shadowMapSize: number
  lampOn?: boolean
}) {
  return (
    <group position={position}>
      {/* Base */}
      <mesh castShadow material={METAL_DARK_MAT}>
        <cylinderGeometry args={[0.06, 0.07, 0.02, 12]} />
      </mesh>
      {/* Arm */}
      <mesh position={[0, 0.2, 0]} castShadow material={LAMP_ARM_MAT}>
        <cylinderGeometry args={[0.008, 0.008, 0.35, 6]} />
      </mesh>
      {/* Shade */}
      <mesh position={[0, 0.38, 0]} castShadow material={LAMP_SHADE_MAT}>
        <cylinderGeometry args={[0.03, 0.07, 0.08, 12, 1, true]} />
      </mesh>
      {/* Bulb glow */}
      <mesh position={[0, 0.36, 0]} material={LAMP_BULB_MAT}>
        <sphereGeometry args={[0.02, 8, 8]} />
      </mesh>
      {lampOn && (
        <pointLight
          position={[0, 0.35, 0]}
          color="#ffeedd"
          intensity={0.6}
          distance={2.5}
          castShadow
          shadow-mapSize-width={shadowMapSize}
          shadow-mapSize-height={shadowMapSize}
          shadow-bias={-0.0003}
          shadow-normalBias={0.02}
        />
      )}
    </group>
  )
}
