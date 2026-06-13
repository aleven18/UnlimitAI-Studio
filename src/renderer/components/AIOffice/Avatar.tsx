import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'

import { usePerformanceLevel } from '../../pages/ai-office/AIOfficePage'
import type { AnimationState } from './AnimationStateMachine'
import type { AvatarStateMachine } from './AnimationStateMachine'
import AvatarArm from './avatar-parts/AvatarArm'
import AvatarEye from './avatar-parts/AvatarEye'
import AvatarLeg from './avatar-parts/AvatarLeg'
import type { StyleConfig } from './avatar-parts/types'
import { mulberry32 } from './DeterministicRandom'
import { easeInOutCubic, lerp } from './Easing'
import { acquireSharedEnvMap } from './SharedTextures'

// ─── Props ────────────────────────────────────────────────────────

interface AvatarProps {
  animationState: AnimationState
  /** State machine instance — Avatar drives its update loop each frame. */
  stateMachine: AvatarStateMachine
  style?: 'realistic' | 'cartoon' | 'q'
}

// ─── Expression State ─────────────────────────────────────────────

interface ExpressionState {
  mouthOpen: number
  smile: number
  browOffset: number
  eyeOffsetX: number
}

const DEFAULT_EXPRESSION: ExpressionState = {
  mouthOpen: 0,
  smile: 0.5,
  browOffset: 0,
  eyeOffsetX: 0
}

// ─── Style Configuration ──────────────────────────────────────────

const STYLES: Record<string, StyleConfig> = {
  realistic: {
    headRadius: 0.22,
    torsoHeight: 0.6,
    torsoWidth: 0.5,
    neckHeight: 0.1,
    neckRadius: 0.055,
    upperArmLen: 0.28,
    lowerArmLen: 0.24,
    armRadius: 0.05,
    handSize: 0.06,
    thumbRadius: 0.018,
    upperLegLen: 0.3,
    lowerLegLen: 0.28,
    legRadius: 0.06,
    eyeRadius: 0.035,
    irisRadius: 0.02,
    eyeSpacing: 0.075,
    mouthRadius: 0.035,
    earScale: [0.4, 0.6, 0.25],
    colors: {
      skin: '#e8b89d',
      shirt: '#4a6fa5',
      shirtPattern: '#3d5f8f',
      pants: '#2d3748',
      hair: '#3a2a1a',
      iris: '#5a3a1a',
      lips: '#b57070'
    },
    patternType: 'solid'
  },
  cartoon: {
    headRadius: 0.28,
    torsoHeight: 0.5,
    torsoWidth: 0.5,
    neckHeight: 0.07,
    neckRadius: 0.06,
    upperArmLen: 0.25,
    lowerArmLen: 0.2,
    armRadius: 0.055,
    handSize: 0.065,
    thumbRadius: 0.02,
    upperLegLen: 0.25,
    lowerLegLen: 0.25,
    legRadius: 0.065,
    eyeRadius: 0.05,
    irisRadius: 0.03,
    eyeSpacing: 0.085,
    mouthRadius: 0.04,
    earScale: [0.45, 0.65, 0.28],
    colors: {
      skin: '#ffcc99',
      shirt: '#5b9bd5',
      shirtPattern: '#4a8ac4',
      pants: '#3b5998',
      hair: '#4a3020',
      iris: '#2266cc',
      lips: '#cc6666'
    },
    patternType: 'stripes'
  },
  q: {
    headRadius: 0.36,
    torsoHeight: 0.3,
    torsoWidth: 0.4,
    neckHeight: 0.04,
    neckRadius: 0.045,
    upperArmLen: 0.18,
    lowerArmLen: 0.15,
    armRadius: 0.045,
    handSize: 0.055,
    thumbRadius: 0.018,
    upperLegLen: 0.2,
    lowerLegLen: 0.18,
    legRadius: 0.05,
    eyeRadius: 0.07,
    irisRadius: 0.045,
    eyeSpacing: 0.1,
    mouthRadius: 0.03,
    earScale: [0.5, 0.7, 0.3],
    colors: {
      skin: '#ffd699',
      shirt: '#ff6b9d',
      shirtPattern: '#e0558a',
      pants: '#845ec2',
      hair: '#ff69b4',
      iris: '#9933ff',
      lips: '#ff6699'
    },
    patternType: 'grid'
  }
}

// ─── Helpers ──────────────────────────────────────────────────────

/** Procedural skin roughness map — smooth base with subtle pore variation */
function createSkinRoughnessMap(): THREE.CanvasTexture {
  const size = 64
  const rand = mulberry32(42)
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = 'rgb(89, 89, 89)'
  ctx.fillRect(0, 0, size, size)
  for (let i = 0; i < 60; i++) {
    const v = 95 + rand() * 20
    ctx.fillStyle = `rgb(${v}, ${v}, ${v})`
    ctx.beginPath()
    ctx.arc(rand() * size, rand() * size, 0.5 + rand(), 0, Math.PI * 2)
    ctx.fill()
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(2, 2)
  return tex
}

/** Procedural clothing pattern texture */
function createClothingPattern(
  baseColor: string,
  patternColor: string,
  type: 'stripes' | 'grid' | 'solid'
): THREE.CanvasTexture {
  const size = 64
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = baseColor
  ctx.fillRect(0, 0, size, size)
  if (type === 'stripes') {
    ctx.fillStyle = patternColor
    for (let y = 0; y < size; y += 8) {
      ctx.fillRect(0, y, size, 3)
    }
  } else if (type === 'grid') {
    ctx.fillStyle = patternColor
    for (let i = 0; i < size; i += 8) {
      ctx.fillRect(0, i, size, 2)
      ctx.fillRect(i, 0, 2, size)
    }
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(3, 3)
  return tex
}

// ─── Hair sway amplitude per animation state (module-level to avoid per-frame allocation) ──

const HAIR_SWAY_AMPLITUDE: Record<AnimationState, number> = {
  idle: 0.01,
  talking: 0.03,
  working: 0.005,
  resting: 0.02
}

// ─── Component ────────────────────────────────────────────────────

/**
 * High-quality 3D avatar for the AI office.
 * Built from primitives with capsule/cylinder limbs, joint spheres,
 * layered eyes, style-specific hair, and procedural materials.
 * Supports idle, talking, working, and resting animation states
 * with facial expression blending and blinking.
 */
export default function Avatar({ animationState, stateMachine, style = 'cartoon' }: AvatarProps) {
  const cfg = STYLES[style]
  const c = cfg.colors
  const { reducedMotion } = usePerformanceLevel()

  // ─── Refs ──────────────────────────────────────────
  const groupRef = useRef<THREE.Group>(null)
  const headRef = useRef<THREE.Group>(null)
  const leftUpperArmRef = useRef<THREE.Group>(null)
  const rightUpperArmRef = useRef<THREE.Group>(null)
  const leftLowerArmRef = useRef<THREE.Group>(null)
  const rightLowerArmRef = useRef<THREE.Group>(null)
  const smileRef = useRef<THREE.Mesh>(null)
  const openMouthRef = useRef<THREE.Mesh>(null)
  const leftEyelidRef = useRef<THREE.Mesh>(null)
  const rightEyelidRef = useRef<THREE.Mesh>(null)
  const leftEyebrowRef = useRef<THREE.Group>(null)
  const rightEyebrowRef = useRef<THREE.Group>(null)
  const leftIrisRef = useRef<THREE.Mesh>(null)
  const rightIrisRef = useRef<THREE.Mesh>(null)

  // Hair refs for sway animation (group ref per style section)
  const hairBaseRef = useRef<THREE.Group>(null)
  const hairLeftTwintailRef = useRef<THREE.Group>(null)
  const hairRightTwintailRef = useRef<THREE.Group>(null)

  const timeRef = useRef(0)
  const expressionRef = useRef<ExpressionState>({ ...DEFAULT_EXPRESSION })

  // Reusable vectors for camera-tracking (avoids per-frame GC)
  const cameraDirRef = useRef(new THREE.Vector3())
  const headWorldPosRef = useRef(new THREE.Vector3())

  const { camera } = useThree()

  // ─── Idle overlay scheduler (deterministic micro-animations) ─────
  const idleOverlayRand = useRef(mulberry32(1234))
  const nextLookAroundAt = useRef(8 + idleOverlayRand.current() * 7) // 8–15s
  const nextThinkAt = useRef(15 + idleOverlayRand.current() * 10) // 15–25s

  // ─── Procedural textures ───────────────────────────
  const skinRoughness = useMemo(() => createSkinRoughnessMap(), [])
  const clothMap = useMemo(
    () => createClothingPattern(c.shirt, c.shirtPattern, cfg.patternType),
    [c.shirt, c.shirtPattern, cfg.patternType]
  )

  // ─── Derived positions ─────────────────────────────
  const hipY = 0.65
  const torsoCenterY = hipY + cfg.torsoHeight / 2
  const shoulderY = hipY + cfg.torsoHeight - 0.05
  const shoulderX = cfg.torsoWidth / 2 + cfg.armRadius
  const neckBaseY = hipY + cfg.torsoHeight
  const headCenterOffsetY = cfg.neckHeight + cfg.headRadius * 0.8

  // Eye/mouth positions relative to head center
  const eyeBaseY = cfg.headRadius * 0.18
  const eyeZ = cfg.headRadius * 0.82
  const eyebrowBaseY = eyeBaseY + cfg.eyeRadius + 0.015
  const mouthBaseY = -cfg.headRadius * 0.3
  const mouthZ = cfg.headRadius * 0.85

  // ─── Animation loop ────────────────────────────────
  useFrame((_, delta) => {
    timeRef.current += delta
    const t = timeRef.current
    if (!groupRef.current) return

    // Drive the state machine — returns blended pose + secondary motion
    const pose = stateMachine.update(delta)

    // ── Apply blended body pose ──
    groupRef.current.position.y = pose.bodyPosY
    groupRef.current.rotation.x = pose.bodyRotX
    groupRef.current.rotation.y = pose.bodyRotY
    groupRef.current.rotation.z = pose.bodyRotZ

    // ── Apply blended head pose ──
    if (headRef.current) {
      headRef.current.rotation.x = pose.headRotX
      headRef.current.rotation.y = pose.headRotY
      headRef.current.rotation.z = pose.headRotZ
    }

    // ── Apply blended arm pose ──
    const armPairs = [
      [leftUpperArmRef, leftLowerArmRef, pose.leftArmRotX] as const,
      [rightUpperArmRef, rightLowerArmRef, pose.rightArmRotX] as const
    ]
    for (const [upperRef, lowerRef, rotX] of armPairs) {
      if (upperRef.current) upperRef.current.rotation.x = rotX
      if (lowerRef.current) lowerRef.current.rotation.x = lerp(0, -0.4, Math.abs(rotX) / 0.8)
    }
    // ── Blink from secondary motion ──
    const lidScale = (1 - pose.blinkValue) * 1.2
    for (const ref of [leftEyelidRef, rightEyelidRef]) {
      if (ref.current) ref.current.scale.y = lidScale
    }

    // ── Target expression per animation state (facial-only, not in pose) ──
    let targetMouthOpen = 0
    let targetSmile = 0.5
    let targetBrow = 0
    let targetEyeX = 0

    switch (animationState) {
      case 'idle':
        targetSmile = 0.5
        break
      case 'talking':
        targetMouthOpen = 0.3 + Math.abs(Math.sin(t * 8)) * 0.7
        targetSmile = 0.3
        targetEyeX = Math.sin(t * 1.5) * 0.015
        break
      case 'working':
        targetSmile = 0.15
        targetBrow = -0.015
        break
      case 'resting':
        targetSmile = 0.3
        break
    }

    // ── Lerp expression values using Easing.lerp ──
    const spd = 1 - Math.pow(0.001, delta)
    const expr = expressionRef.current
    expr.mouthOpen = lerp(expr.mouthOpen, targetMouthOpen, spd)
    expr.smile = lerp(expr.smile, targetSmile, spd)
    expr.browOffset = lerp(expr.browOffset, targetBrow, spd)
    expr.eyeOffsetX = lerp(expr.eyeOffsetX, targetEyeX, delta * 3)

    // ── Mouth animation ──
    if (smileRef.current) {
      smileRef.current.visible = expr.mouthOpen < 0.3
    }
    if (openMouthRef.current) {
      openMouthRef.current.scale.y = 0.1 + expr.mouthOpen * 0.9
      openMouthRef.current.scale.x = 0.5 + expr.mouthOpen * 0.5
      openMouthRef.current.visible = expr.mouthOpen >= 0.1
    }

    // ── Eyebrow frown (working) ──
    for (const ref of [leftEyebrowRef, rightEyebrowRef]) {
      if (ref.current) ref.current.position.y = eyebrowBaseY + expr.browOffset
    }

    // ── Camera-tracking iris offset (skip if reducedMotion) ──
    let trackIrisX = 0
    let trackIrisY = 0
    if (!reducedMotion && headRef.current) {
      headRef.current.getWorldPosition(headWorldPosRef.current)
      cameraDirRef.current.copy(camera.position).sub(headWorldPosRef.current).normalize()
      const maxOffset = 0.02
      trackIrisX = THREE.MathUtils.clamp(cameraDirRef.current.x * maxOffset * 5, -maxOffset, maxOffset)
      trackIrisY = THREE.MathUtils.clamp(cameraDirRef.current.y * maxOffset * 3, -maxOffset * 0.5, maxOffset * 0.5)
    }

    // ── Eye lateral movement (talking) + camera tracking ──
    for (const irisRef of [leftIrisRef, rightIrisRef]) {
      if (irisRef.current) {
        irisRef.current.position.x = lerp(irisRef.current.position.x, expr.eyeOffsetX + trackIrisX, delta * 3)
        irisRef.current.position.y = lerp(irisRef.current.position.y, trackIrisY, delta * 3)
      }
    }

    // ── Idle overlay micro-animations (lookAround, think) — skip if reducedMotion
    if (!reducedMotion && animationState === 'idle' && !stateMachine.overlay.isActive()) {
      if (t >= nextLookAroundAt.current) {
        const duration = 2 + idleOverlayRand.current() * 1 // 2–3s
        stateMachine.startOverlay('lookAround', duration)
        nextLookAroundAt.current = t + 8 + idleOverlayRand.current() * 7 // next in 8–15s
      } else if (t >= nextThinkAt.current) {
        const duration = 1 + idleOverlayRand.current() * 1 // 1–2s
        stateMachine.startOverlay('think', duration)
        nextThinkAt.current = t + 15 + idleOverlayRand.current() * 10 // next in 15–25s
      }
    }

    // ── Apply overlay visuals (lookAround / think) ──
    const overlayType = stateMachine.overlay.getType()
    if (overlayType && headRef.current) {
      const rawP = stateMachine.overlay.getProgress()
      // Bell curve: rise then fall so animation returns to start
      const bell = Math.min(rawP * 2, 2 - rawP * 2)
      const eased = easeInOutCubic(bell)

      if (overlayType === 'lookAround') {
        // Head Y-axis rotation: look left/right ±0.3 rad
        headRef.current.rotation.y += (eased - 0.5) * 0.6
        // Iris follows head direction
        const irisOffset = eased * 0.03 - 0.015
        for (const ref of [leftIrisRef, rightIrisRef]) {
          if (ref.current) ref.current.position.x += irisOffset
        }
      } else if (overlayType === 'think') {
        // Head X-axis tilt: slight upward look 0.05 rad
        headRef.current.rotation.x += eased * 0.05
        // Eyebrow raise
        for (const ref of [leftEyebrowRef, rightEyebrowRef]) {
          if (ref.current) ref.current.position.y += eased * 0.012
        }
        // Slight eyelid close
        const lidOverlay = eased * 0.2
        for (const ref of [leftEyelidRef, rightEyelidRef]) {
          if (ref.current) ref.current.scale.y += lidOverlay
        }
      }
    }

    // ── Hair sway (amplitude varies by animationState) — skip if reducedMotion
    if (!reducedMotion) {
      const swayAmp = HAIR_SWAY_AMPLITUDE[animationState] ?? 0.01
      const swayZ = Math.sin(t * 0.4) * swayAmp
      const swayX = Math.cos(t * 0.3) * swayAmp * 0.5

      // Cartoon & realistic: base hair sway (hemisphere / overlapping spheres)
      if (hairBaseRef.current) {
        hairBaseRef.current.rotation.z = swayZ
        hairBaseRef.current.rotation.x = swayX
      }
      // Q-style: twintail sway (heavier, delayed)
      const twintails = [
        [hairLeftTwintailRef, 0.5],
        [hairRightTwintailRef, 1.5]
      ] as const
      for (const [ref, phase] of twintails) {
        if (ref.current) ref.current.rotation.z = Math.sin(t * 0.35 + phase) * swayAmp * 1.2
      }
    }
  })

  // ─── Shared material instances (GPU-efficient, memoized) ──
  // envMap is acquired via shared singleton — release on unmount
  const avatarEnvMapHandle = useMemo(() => acquireSharedEnvMap(), [])
  const avatarEnvMap = avatarEnvMapHandle.texture

  const mats = useMemo(() => {
    const hairRoughness = style === 'cartoon' ? 0.6 : style === 'q' ? 0.5 : 0.65

    return {
      skin: new THREE.MeshPhysicalMaterial({
        color: c.skin,
        roughness: 0.35,
        roughnessMap: skinRoughness,
        clearcoat: 0.1,
        clearcoatRoughness: 0.8
      }),
      eyelid: new THREE.MeshPhysicalMaterial({ color: c.skin, roughness: 0.35 }),
      shirt: new THREE.MeshPhysicalMaterial({ color: c.shirt, roughness: 0.6 }),
      pants: new THREE.MeshPhysicalMaterial({ color: c.pants, roughness: 0.6 }),
      hair: new THREE.MeshPhysicalMaterial({ color: c.hair, roughness: hairRoughness }),
      eyeWhite: new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.15 }),
      iris: new THREE.MeshPhysicalMaterial({
        color: c.iris,
        roughness: 0.2,
        metalness: 0.1,
        envMap: avatarEnvMap,
        envMapIntensity: 0.15
      }),
      pupil: new THREE.MeshPhysicalMaterial({ color: '#111111', roughness: 0.1 }),
      eyeHighlight: new THREE.MeshPhysicalMaterial({
        color: '#ffffff',
        emissive: '#ffffff',
        emissiveIntensity: 0.8
      }),
      lip: new THREE.MeshPhysicalMaterial({ color: c.lips, roughness: 0.3 }),
      eyebrow: new THREE.MeshPhysicalMaterial({ color: c.hair, roughness: 0.5 }),
      shoe: new THREE.MeshPhysicalMaterial({ color: '#333333', roughness: 0.7 }),
      chairSeat: new THREE.MeshPhysicalMaterial({ color: '#444444', roughness: 0.7 }),
      chairMetal: new THREE.MeshPhysicalMaterial({
        color: '#666666',
        roughness: 0.4,
        metalness: 0.3,
        envMap: avatarEnvMap,
        envMapIntensity: 0.2
      }),
      torso: new THREE.MeshPhysicalMaterial({ map: clothMap, roughness: 0.6, clearcoat: 0.05 })
    }
  }, [c.skin, c.shirt, c.pants, c.hair, c.iris, c.lips, style, skinRoughness, clothMap, avatarEnvMap])

  // Dispose GPU resources (materials + textures) on unmount or style change
  useEffect(() => {
    const m = mats
    return () => {
      Object.values(m).forEach((mat: THREE.MeshPhysicalMaterial) => mat.dispose())
      avatarEnvMapHandle.release()
      skinRoughness.dispose()
      clothMap.dispose()
    }
  }, [mats, avatarEnvMapHandle, skinRoughness, clothMap])

  return (
    <group ref={groupRef}>
      {/* ─── TORSO (capsule) ─── */}
      <mesh position={[0, torsoCenterY, 0]} scale={[1, 1, 0.65]} material={mats.torso}>
        <capsuleGeometry args={[cfg.torsoWidth / 2, cfg.torsoHeight * 0.5, 8, 16]} />
      </mesh>

      {/* ─── NECK ─── */}
      <group position={[0, neckBaseY, 0]}>
        <mesh position={[0, cfg.neckHeight / 2, 0]} material={mats.skin}>
          <cylinderGeometry args={[cfg.neckRadius, cfg.neckRadius, cfg.neckHeight, 8]} />
        </mesh>

        {/* ─── HEAD ─── */}
        <group ref={headRef} position={[0, headCenterOffsetY, 0]}>
          {/* Cranium */}
          <mesh material={mats.skin}>
            <sphereGeometry args={[cfg.headRadius, 32, 32]} />
          </mesh>

          {/* Ears (ellipsoid) */}
          {([-1, 1] as const).map((sign) => (
            <mesh key={sign} position={[sign * cfg.headRadius * 0.92, 0, 0]} scale={cfg.earScale} material={mats.skin}>
              <sphereGeometry args={[cfg.headRadius * 0.25, 8, 8]} />
            </mesh>
          ))}

          {/* ─── EYES ─── */}
          {[
            ['left', -cfg.eyeSpacing, leftIrisRef, leftEyelidRef, leftEyebrowRef] as const,
            ['right', cfg.eyeSpacing, rightIrisRef, rightEyelidRef, rightEyebrowRef] as const
          ].map(([side, sp, irisRef, eyelidRef, eyebrowRef]) => (
            <AvatarEye
              key={side}
              side={side}
              cfg={cfg}
              mats={mats}
              posX={sp}
              posY={eyeBaseY}
              posZ={eyeZ}
              irisRef={irisRef}
              eyelidRef={eyelidRef}
              eyebrowRef={eyebrowRef}
              eyebrowY={eyebrowBaseY}
            />
          ))}

          {/* ─── MOUTH ─── */}
          <group position={[0, mouthBaseY, mouthZ]}>
            {/* Smile curve (visible in idle/resting) */}
            <mesh ref={smileRef} rotation={[Math.PI, 0, 0]} material={mats.lip}>
              <torusGeometry args={[cfg.mouthRadius, 0.006, 8, 16, Math.PI * 0.6]} />
            </mesh>
            {/* Open mouth ellipse (visible in talking) */}
            <mesh
              ref={openMouthRef}
              position={[0, 0, 0.005]}
              visible={false}
              scale={[0.5, 0.1, 0.3]}
              material={mats.lip}>
              <sphereGeometry args={[cfg.mouthRadius * 0.8, 12, 12]} />
            </mesh>
          </group>

          {/* ─── HAIR (style-specific) ─── */}
          {style === 'cartoon' && (
            <group ref={hairBaseRef}>
              {/* Short hair: hemisphere + bangs */}
              <mesh position={[0, cfg.headRadius * 0.35, -cfg.headRadius * 0.1]} material={mats.hair}>
                <sphereGeometry args={[cfg.headRadius * 1.05, 16, 16, 0, Math.PI * 2, 0, Math.PI * 0.5]} />
              </mesh>
              <mesh
                position={[-cfg.headRadius * 0.2, cfg.headRadius * 0.55, cfg.headRadius * 0.6]}
                material={mats.hair}>
                <boxGeometry args={[cfg.headRadius * 0.5, cfg.headRadius * 0.2, cfg.headRadius * 0.15]} />
              </mesh>
              <mesh
                position={[cfg.headRadius * 0.15, cfg.headRadius * 0.55, cfg.headRadius * 0.65]}
                material={mats.hair}>
                <boxGeometry args={[cfg.headRadius * 0.4, cfg.headRadius * 0.18, cfg.headRadius * 0.12]} />
              </mesh>
            </group>
          )}

          {style === 'q' && (
            <>
              {/* Big wavy hair base */}
              <group ref={hairBaseRef}>
                <mesh position={[0, cfg.headRadius * 0.2, -cfg.headRadius * 0.15]} material={mats.hair}>
                  <sphereGeometry args={[cfg.headRadius * 1.15, 16, 16, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
                </mesh>
              </group>
              {/* Twin tails (left/right, mirrored) */}
              {(
                [
                  ['left', -1, hairLeftTwintailRef, 0.3],
                  ['right', 1, hairRightTwintailRef, -0.3]
                ] as const
              ).map(([key, sign, ref, rotZ]) => (
                <group
                  key={key}
                  ref={ref}
                  position={[sign * cfg.headRadius * 0.7, cfg.headRadius * 0.3, -cfg.headRadius * 0.3]}>
                  <mesh position={[0, -cfg.headRadius * 0.3, 0]} rotation={[0, 0, rotZ as number]} material={mats.hair}>
                    <coneGeometry args={[cfg.headRadius * 0.2, cfg.headRadius * 0.8, 8]} />
                  </mesh>
                  <mesh position={[0, -cfg.headRadius * 0.7, 0]} material={mats.hair}>
                    <sphereGeometry args={[cfg.headRadius * 0.15, 8, 8]} />
                  </mesh>
                </group>
              ))}
              {/* Thick bangs */}
              <mesh position={[0, cfg.headRadius * 0.65, cfg.headRadius * 0.5]} material={mats.hair}>
                <boxGeometry args={[cfg.headRadius * 1.2, cfg.headRadius * 0.15, cfg.headRadius * 0.2]} />
              </mesh>
            </>
          )}

          {style === 'realistic' && (
            <group ref={hairBaseRef}>
              {/* Clean short hair: overlapping spheres */}
              <mesh position={[0, cfg.headRadius * 0.3, 0]} material={mats.hair}>
                <sphereGeometry args={[cfg.headRadius * 1.04, 16, 16, 0, Math.PI * 2, 0, Math.PI * 0.45]} />
              </mesh>
              {([-1, 1] as const).map((sign) => (
                <mesh
                  key={sign}
                  position={[sign * cfg.headRadius * 0.3, cfg.headRadius * 0.45, cfg.headRadius * 0.2]}
                  material={mats.hair}>
                  <sphereGeometry args={[cfg.headRadius * 0.4, 12, 12]} />
                </mesh>
              ))}
              <mesh position={[0, cfg.headRadius * 0.5, cfg.headRadius * 0.35]} material={mats.hair}>
                <sphereGeometry args={[cfg.headRadius * 0.35, 12, 12]} />
              </mesh>
            </group>
          )}
        </group>
      </group>

      {/* ─── ARMS ─── */}
      {[
        ['left', -shoulderX, leftUpperArmRef, leftLowerArmRef] as const,
        ['right', shoulderX, rightUpperArmRef, rightLowerArmRef] as const
      ].map(([side, shX, upperRef, lowerRef]) => (
        <AvatarArm
          key={side}
          side={side}
          cfg={cfg}
          mats={mats}
          shoulderX={shX}
          shoulderY={shoulderY}
          upperArmRef={upperRef}
          lowerArmRef={lowerRef}
        />
      ))}

      {/* ─── LEGS ─── */}
      {(['left', 'right'] as const).map((side) => (
        <AvatarLeg
          key={side}
          side={side}
          cfg={cfg}
          mats={mats}
          hipX={(side === 'left' ? -1 : 1) * cfg.torsoWidth * 0.25}
          hipY={hipY}
        />
      ))}

      {/* ─── CHAIR ─── */}
      <group position={[0, 0.6, -0.2]}>
        <mesh position={[0, 0, 0]} material={mats.chairSeat}>
          <boxGeometry args={[0.6, 0.08, 0.5]} />
        </mesh>
        <mesh position={[0, 0.35, -0.22]} material={mats.chairSeat}>
          <boxGeometry args={[0.6, 0.6, 0.06]} />
        </mesh>
        <mesh position={[0, -0.3, 0]} material={mats.chairMetal}>
          <cylinderGeometry args={[0.03, 0.03, 0.5]} />
        </mesh>
        <mesh position={[0, -0.55, 0]} material={mats.chairMetal}>
          <cylinderGeometry args={[0.25, 0.25, 0.04, 5]} />
        </mesh>
      </group>
    </group>
  )
}
