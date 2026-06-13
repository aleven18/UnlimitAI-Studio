import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { analyzeEmotion } from './emotionAnalyzer'
import type { HealthAwarenessResult } from './useHealthAwareness'
import { useVRMLipSync } from './useVRMLipSync'
import { useVRMLoader } from './useVRMLoader'

// ─── Types ────────────────────────────────────────────────────────

export interface VRMAvatarProps {
  /** URL of the `.vrm` file to load. */
  modelUrl: string
  /** Current animation state driving the avatar. */
  animationState: 'idle' | 'talking' | 'thinking'
  /** Audio element to drive lip-sync during 'talking' state. */
  audioElement?: HTMLAudioElement | null
  /** AI reply text used for emotion analysis. */
  emotionText?: string
  /** Health awareness result — overrides emotion expression when present. */
  healthAwareness?: HealthAwarenessResult | null
}

// ─── Constants ────────────────────────────────────────────────────

const BLINK_INTERVAL_IDLE = 4_000 // ms between blinks in idle
const BLINK_INTERVAL_THINKING = 1_800 // faster blinks when thinking
const BLINK_DURATION = 120 // ms the eyes stay closed

const BREATH_AMPLITUDE = 0.002
const BREATH_SPEED = 1.8

const HEAD_SWAY_AMPLITUDE = 0.03
const HEAD_SWAY_SPEED = 2.5

const HEAD_TILT_AMOUNT = 0.12

// ─── Component ────────────────────────────────────────────────────

/**
 * Complete VRM avatar component.
 *
 * Handles model loading, animation, lip-sync, and emotion-driven
 * facial expressions.
 *
 * **Must be rendered inside a `<Canvas>` component.**
 */
export function VRMAvatar({
  modelUrl,
  animationState,
  audioElement = null,
  emotionText,
  healthAwareness = null
}: VRMAvatarProps): null {
  const { vrm, blendShapes } = useVRMLoader(modelUrl)
  const { startLipSync, stopLipSync } = useVRMLipSync(vrm)
  const { camera } = useThree()

  // ── Emotion ────────────────────────────────────────────────────
  const emotionFromText = useMemo(() => {
    if (!emotionText) return { expression: 'neutral', intensity: 0.5, confidence: 0.3 }
    return analyzeEmotion(emotionText)
  }, [emotionText])

  // Health awareness overrides emotion-text when present
  const currentEmotion = useMemo(() => {
    if (healthAwareness) {
      return {
        expression: healthAwareness.suggestedExpression,
        intensity: healthAwareness.expressionIntensity,
        confidence: 1
      }
    }
    return emotionFromText
  }, [healthAwareness, emotionFromText])

  // ── Blink state ────────────────────────────────────────────────
  const blinkTimerRef = useRef(0)
  const blinkPhaseRef = useRef<'open' | 'closing' | 'opening'>('open')
  const blinkStartRef = useRef(0)

  // ── Animation refs ─────────────────────────────────────────────
  const animClockRef = useRef(0)
  const prevStateRef = useRef<VRMAvatarProps['animationState']>(animationState)

  // ── Head bone ref for lookAt / animations ──────────────────────
  const headBoneRef = useRef<THREE.Bone | null>(null)
  const tmpVec3A = useRef(new THREE.Vector3())
  const tmpVec3B = useRef(new THREE.Vector3())
  const tmpQuat = useRef(new THREE.Quaternion())

  // Cache the head bone when VRM loads.
  useEffect(() => {
    if (!vrm) return
    const boneNode = vrm.humanoid?.getNormalizedBoneNode('head')
    if (boneNode) headBoneRef.current = boneNode as THREE.Bone
  }, [vrm])

  // ── Lip-sync lifecycle ─────────────────────────────────────────
  useEffect(() => {
    if (animationState === 'talking' && audioElement) {
      startLipSync(audioElement)
    } else {
      stopLipSync()
    }
    return () => {
      stopLipSync()
    }
  }, [animationState, audioElement, startLipSync, stopLipSync])

  // ── Simulated LipSync: programmatic mouth animation when talking without audio ──
  const simLipSyncClockRef = useRef(0)

  // ── Reset blink when state changes ─────────────────────────────
  if (prevStateRef.current !== animationState) {
    prevStateRef.current = animationState
    blinkTimerRef.current = 0
    blinkPhaseRef.current = 'open'
  }

  // ── Per-frame animation driver ─────────────────────────────────
  useFrame((_, delta) => {
    if (!vrm) return

    animClockRef.current += delta
    const t = animClockRef.current

    // ── Emotion expression (blend with animation) ──────────────
    if (animationState !== 'talking') {
      // During talking, lip-sync controls mouth; don't override.
      blendShapes.setValue(currentEmotion.expression, currentEmotion.intensity * 0.6)
    }

    // ── Simulated LipSync (Fix #2) ─────────────────────────────
    // When talking without a real audio element, drive mouth shapes procedurally
    if (animationState === 'talking' && !audioElement) {
      simLipSyncClockRef.current += delta
      const st = simLipSyncClockRef.current
      // Rhythmic mouth open/close at ~5 Hz with variation
      const mouthOpen = (Math.sin(st * Math.PI * 10) * 0.5 + 0.5) * 0.7 + 0.1
      const mouthRound = (Math.sin(st * Math.PI * 7 + 1.2) * 0.5 + 0.5) * 0.4
      const mouthWide = (Math.sin(st * Math.PI * 8.5 + 2.4) * 0.5 + 0.5) * 0.3
      blendShapes.setValue('aa', mouthOpen)
      blendShapes.setValue('ou', mouthRound)
      blendShapes.setValue('ih', mouthWide)
    } else if (animationState !== 'talking') {
      // Reset simulated clock when not talking
      simLipSyncClockRef.current = 0
    }

    // ── Breathing (idle / base) ────────────────────────────────
    const breathOffset = Math.sin(t * BREATH_SPEED) * BREATH_AMPLITUDE
    if (vrm.scene) {
      vrm.scene.position.y = breathOffset
    }

    // ── Blinking ───────────────────────────────────────────────
    const blinkInterval = animationState === 'thinking' ? BLINK_INTERVAL_THINKING : BLINK_INTERVAL_IDLE

    if (blinkPhaseRef.current === 'open') {
      blendShapes.setValue('blink', 0)
      blinkTimerRef.current += delta * 1000
      if (blinkTimerRef.current >= blinkInterval) {
        blinkPhaseRef.current = 'closing'
        blinkStartRef.current = t
        blinkTimerRef.current = 0
      }
    } else if (blinkPhaseRef.current === 'closing') {
      const elapsed = (t - blinkStartRef.current) * 1000
      const progress = Math.min(1, elapsed / (BLINK_DURATION / 2))
      blendShapes.setValue('blink', progress)
      if (progress >= 1) {
        blinkPhaseRef.current = 'opening'
        blinkStartRef.current = t
      }
    } else {
      // opening
      const elapsed = (t - blinkStartRef.current) * 1000
      const progress = Math.min(1, elapsed / (BLINK_DURATION / 2))
      blendShapes.setValue('blink', 1 - progress)
      if (progress >= 1) {
        blinkPhaseRef.current = 'open'
        blendShapes.setValue('blink', 0)
      }
    }

    // ── State-specific animations ──────────────────────────────
    const headBone = headBoneRef.current
    if (headBone) {
      switch (animationState) {
        case 'idle':
          // Subtle idle sway — already handled by breathing
          headBone.rotation.x = 0
          headBone.rotation.z = 0
          break

        case 'talking': {
          // Slight head sway while talking
          const swayX = Math.sin(t * HEAD_SWAY_SPEED) * HEAD_SWAY_AMPLITUDE
          const swayZ = Math.cos(t * HEAD_SWAY_SPEED * 0.7) * HEAD_SWAY_AMPLITUDE * 0.5
          headBone.rotation.x = swayX * 0.3
          headBone.rotation.z = swayZ
          break
        }

        case 'thinking':
          // Head tilt
          headBone.rotation.x = HEAD_TILT_AMOUNT * 0.5
          headBone.rotation.z = HEAD_TILT_AMOUNT
          break
      }

      // ── Look at camera ────────────────────────────────────────
      const headWorldPos = tmpVec3A.current
      headBone.getWorldPosition(headWorldPos)
      const dirToCamera = tmpVec3B.current
      dirToCamera.subVectors(camera.position, headWorldPos).normalize()
      // Convert world direction to bone-local space
      const parentWorldQuat = tmpQuat.current
      headBone.parent?.getWorldQuaternion(parentWorldQuat)
      dirToCamera.applyQuaternion(parentWorldQuat.invert())
      // Blend look-at with existing animation (50/50)
      const lookYaw = Math.atan2(dirToCamera.x, dirToCamera.z)
      const lookPitch = Math.asin(Math.max(-1, Math.min(1, -dirToCamera.y)))
      headBone.rotation.y = headBone.rotation.y * 0.5 + lookYaw * 0.5
      headBone.rotation.x = headBone.rotation.x * 0.7 + lookPitch * 0.3
    }
  })

  // This component renders nothing itself — useVRMLoader adds the VRM to the scene.
  return null
}
