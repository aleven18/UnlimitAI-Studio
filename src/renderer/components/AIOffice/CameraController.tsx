import { useFrame, useThree } from '@react-three/fiber'
import { useRef } from 'react'
import { MathUtils, Vector3 } from 'three'

import { usePerformanceLevel } from '../../pages/ai-office/AIOfficePage'

/** Reusable zero vector for shake decay lerp target — avoids per-frame allocation */
const ZERO_VEC3 = new Vector3(0, 0, 0)

/** Camera preset definitions — position + lookAt target */
export interface CameraPreset {
  key: string
  position: Vector3
  target: Vector3
}

export const CAMERA_PRESETS: Record<string, CameraPreset> = {
  overview: {
    key: 'overview',
    position: new Vector3(4, 4, 4),
    target: new Vector3(0, 1, 0)
  },
  'front-close': {
    key: 'front-close',
    position: new Vector3(0, 1.4, 1.8),
    target: new Vector3(0, 1.2, 0)
  },
  'side-profile': {
    key: 'side-profile',
    position: new Vector3(2.5, 1.3, 0),
    target: new Vector3(0, 1.1, 0)
  },
  'over-shoulder': {
    key: 'over-shoulder',
    position: new Vector3(0.3, 1.5, -0.8),
    target: new Vector3(0, 1.1, -1.5)
  },
  'low-angle': {
    key: 'low-angle',
    position: new Vector3(1.5, 0.3, 2),
    target: new Vector3(0, 1.2, 0)
  }
}

interface CameraControllerProps {
  /** Which camera preset to use */
  preset?: string
  /** Whether auto-rotate is active (only in idle) */
  autoRotate?: boolean
  /** Current avatar animation state — triggers camera shake when talking */
  animationState?: string
}

/**
 * Cinematic camera controller for the AI Office scene.
 *
 * - Smooth-damp transitions between presets (1–2s)
 * - Auto-rotate when avatar is idle
 * - Subtle camera shake when avatar is talking
 */
export default function CameraController({
  preset = 'overview',
  autoRotate = false,
  animationState = 'idle'
}: CameraControllerProps) {
  const { camera } = useThree()
  const { reducedMotion } = usePerformanceLevel()

  // Smooth-damp state
  const currentTarget = useRef(new Vector3(0, 1, 0))

  // Reusable Vector3 to avoid per-frame allocations in useFrame
  const reusablePos = useRef(new Vector3())

  // Shake state
  const shakeOffset = useRef(new Vector3())
  const shakeTime = useRef(0)

  // Orbit state for seamless autoRotate toggle — angle/radius captured on enable
  const autoRotateRef = useRef(false)
  const orbitAngleRef = useRef(0)
  const orbitRadiusRef = useRef(0)

  useFrame((_state, delta) => {
    const targetPreset = CAMERA_PRESETS[preset] ?? CAMERA_PRESETS.overview
    const smoothTime = 1.5 // seconds for transition

    // Smooth-damp camera position toward preset (reuse cached Vector3)
    const newPos = reusablePos.current.copy(camera.position)
    newPos.x = MathUtils.damp(newPos.x, targetPreset.position.x, 1 / smoothTime, delta)
    newPos.y = MathUtils.damp(newPos.y, targetPreset.position.y, 1 / smoothTime, delta)
    newPos.z = MathUtils.damp(newPos.z, targetPreset.position.z, 1 / smoothTime, delta)

    // Smooth-damp look-at target
    currentTarget.current.x = MathUtils.damp(currentTarget.current.x, targetPreset.target.x, 1 / smoothTime, delta)
    currentTarget.current.y = MathUtils.damp(currentTarget.current.y, targetPreset.target.y, 1 / smoothTime, delta)
    currentTarget.current.z = MathUtils.damp(currentTarget.current.z, targetPreset.target.z, 1 / smoothTime, delta)

    // Capture orbit angle/radius from current camera on false→true transition
    if (autoRotate && !autoRotateRef.current) {
      const dx = newPos.x - currentTarget.current.x
      const dz = newPos.z - currentTarget.current.z
      orbitAngleRef.current = Math.atan2(dz, dx)
      orbitRadiusRef.current = Math.sqrt(dx * dx + dz * dz)
    }
    autoRotateRef.current = autoRotate

    // Auto-rotate: orbit around target when idle and enabled — force-disable when reducedMotion
    if (!reducedMotion && autoRotate && animationState === 'idle') {
      orbitAngleRef.current += delta * 0.05 // ~2 min per full orbit
      const radius = orbitRadiusRef.current
      newPos.x = currentTarget.current.x + Math.cos(orbitAngleRef.current) * radius
      newPos.z = currentTarget.current.z + Math.sin(orbitAngleRef.current) * radius
    }

    // Camera shake when talking — disabled when reducedMotion
    if (!reducedMotion && animationState === 'talking') {
      shakeTime.current += delta
      const magnitude = 0.005
      // Deterministic sine-wave noise for smooth, frame-rate-independent shake
      const shakeT = shakeTime.current
      const sx = Math.sin(shakeT * 13.7) * Math.cos(shakeT * 7.3) * magnitude
      const sy = Math.sin(shakeT * 11.3) * Math.cos(shakeT * 5.7) * magnitude
      const sz = Math.sin(shakeT * 9.1) * Math.cos(shakeT * 3.9) * magnitude
      shakeOffset.current.set(sx, sy, sz)
      newPos.add(shakeOffset.current)
    } else {
      // Smooth decay — lerp toward zero instead of instant reset
      shakeOffset.current.lerp(ZERO_VEC3, 1 - Math.pow(0.01, delta))
      newPos.add(shakeOffset.current)
    }

    camera.position.copy(newPos)
    camera.lookAt(currentTarget.current)
  })

  return null // no rendered output
}
