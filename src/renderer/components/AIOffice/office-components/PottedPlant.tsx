/** Upgraded plant — multiple species */
import {
  CACTUS_GREEN_MAT,
  CERAMIC_POT_MAT,
  LEAF_CLUSTER_A_MAT,
  LEAF_CLUSTER_B_MAT,
  LEAF_CLUSTER_C_MAT,
  PLANT_STEM_MAT,
  SOIL_MAT,
  SUCCULENT_CENTER_MAT,
  TERRACOTTA_MAT
} from '../office-materials'
import { SucculentLeaves } from './SucculentLeaves'

export function PottedPlant({
  position,
  variant = 'leafy'
}: {
  position: [number, number, number]
  variant?: 'leafy' | 'cactus' | 'succulent'
}) {
  if (variant === 'cactus') {
    return (
      <group position={position}>
        {/* Terracotta pot */}
        <mesh position={[0, 0.12, 0]} castShadow material={TERRACOTTA_MAT}>
          <cylinderGeometry args={[0.08, 0.06, 0.24, 10]} />
        </mesh>
        <mesh position={[0, 0.25, 0]} material={SOIL_MAT}>
          <cylinderGeometry args={[0.07, 0.07, 0.01, 10]} />
        </mesh>
        {/* Cactus body */}
        <mesh position={[0, 0.42, 0]} castShadow material={CACTUS_GREEN_MAT}>
          <cylinderGeometry args={[0.035, 0.04, 0.3, 8]} />
        </mesh>
        {/* Cactus arms */}
        <mesh position={[0.06, 0.48, 0]} castShadow material={CACTUS_GREEN_MAT}>
          <cylinderGeometry args={[0.02, 0.025, 0.15, 6]} />
        </mesh>
      </group>
    )
  }

  if (variant === 'succulent') {
    return (
      <group position={position}>
        {/* Ceramic pot */}
        <mesh position={[0, 0.08, 0]} castShadow material={CERAMIC_POT_MAT}>
          <cylinderGeometry args={[0.06, 0.05, 0.16, 10]} />
        </mesh>
        {/* Succulent rosette — single InstancedMesh (8 leaves) */}
        <SucculentLeaves />
        <mesh position={[0, 0.2, 0]} material={SUCCULENT_CENTER_MAT}>
          <sphereGeometry args={[0.02, 6, 6]} />
        </mesh>
      </group>
    )
  }

  // Default: leafy plant
  return (
    <group position={position}>
      {/* Pot */}
      <mesh position={[0, 0.15, 0]} castShadow material={TERRACOTTA_MAT}>
        <cylinderGeometry args={[0.12, 0.1, 0.3, 10]} />
      </mesh>
      <mesh position={[0, 0.31, 0]} material={SOIL_MAT}>
        <cylinderGeometry args={[0.11, 0.11, 0.02, 10]} />
      </mesh>
      {/* Stem */}
      <mesh position={[0, 0.55, 0]} castShadow material={PLANT_STEM_MAT}>
        <cylinderGeometry args={[0.015, 0.015, 0.45, 4]} />
      </mesh>
      {/* Leaf clusters */}
      <mesh position={[0, 0.75, 0]} castShadow material={LEAF_CLUSTER_A_MAT}>
        <sphereGeometry args={[0.15, 10, 10]} />
      </mesh>
      <mesh position={[0.1, 0.65, 0.05]} castShadow material={LEAF_CLUSTER_B_MAT}>
        <sphereGeometry args={[0.1, 8, 8]} />
      </mesh>
      <mesh position={[-0.08, 0.7, -0.06]} castShadow material={LEAF_CLUSTER_C_MAT}>
        <sphereGeometry args={[0.08, 8, 8]} />
      </mesh>
    </group>
  )
}
