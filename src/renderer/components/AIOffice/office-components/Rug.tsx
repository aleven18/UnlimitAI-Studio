/** Rug on floor */
import { RUG_MAT } from '../office-materials'

export function Rug({ position }: { position: [number, number, number] }) {
  return (
    <mesh position={position} rotation={[-Math.PI / 2, 0, 0.1]} receiveShadow material={RUG_MAT}>
      <circleGeometry args={[0.9, 32]} />
    </mesh>
  )
}
