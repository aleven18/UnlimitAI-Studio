/** Pen on desk */
import { PEN_BODY_MAT } from '../office-materials'

export function Pen({ position }: { position: [number, number, number] }) {
  return (
    <mesh position={position} rotation={[0, 0, Math.PI / 2 + 0.1]} castShadow material={PEN_BODY_MAT}>
      <cylinderGeometry args={[0.005, 0.005, 0.15, 6]} />
    </mesh>
  )
}
