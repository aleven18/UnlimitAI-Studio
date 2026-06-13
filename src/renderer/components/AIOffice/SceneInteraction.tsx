/**
 * Interactive object wrapper and tooltip for the 3D AI Office scene.
 *
 * Provides hover highlighting (scale + emissive), click bounce animation,
 * pointer cursor, and a delayed tooltip via drei Html.
 *
 * Respects reducedMotion: disables scale/emissive/bounce animations.
 * All user-facing strings go through i18n (ai_office.interaction.*).
 */

import { Html } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import * as THREE from 'three'

import { usePerformanceLevel } from '../../pages/ai-office/AIOfficePage'

// ─── Constants ────────────────────────────────────────────────────────────────

const HOVER_SCALE = 1.05
const CLICK_SCALE = 1.1
const BOUNCE_DURATION_MS = 200
const TOOLTIP_DELAY_MS = 200
const EMISSIVE_INTENSITY_BOOST = 0.15
const DEFAULT_EMISSIVE_COLOR = new THREE.Color(0x000000)

// ─── Types ────────────────────────────────────────────────────────────────────

export interface InteractiveObjectProps {
  children: ReactNode
  /** i18n key for object name, e.g. 'ai_office.interaction.monitor.name' */
  nameKey: string
  /** i18n key for object description */
  descriptionKey: string
  /** Optional: called on click (e.g. desk lamp toggle) */
  onClickAction?: () => void
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Snapshot of original material emissive state for restoration */
interface MaterialSnapshot {
  material: THREE.MeshPhysicalMaterial
  emissive: THREE.Color
  emissiveIntensity: number
}

/**
 * Collect all MeshPhysicalMaterial instances from a Three.js subtree.
 * Traverses the group and returns snapshots of emissive properties.
 */
function snapshotEmissive(group: THREE.Group): MaterialSnapshot[] {
  const snapshots: MaterialSnapshot[] = []
  group.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      const mat = child.material
      if (mat instanceof THREE.MeshPhysicalMaterial) {
        snapshots.push({
          material: mat,
          emissive: mat.emissive.clone(),
          emissiveIntensity: mat.emissiveIntensity
        })
      }
    }
  })
  return snapshots
}

/** Apply emissive highlight to all MeshPhysicalMaterial in a group */
function applyEmissiveHighlight(group: THREE.Group): MaterialSnapshot[] {
  const snapshots = snapshotEmissive(group)
  for (const { material } of snapshots) {
    material.emissive.set(DEFAULT_EMISSIVE_COLOR)
    material.emissiveIntensity = EMISSIVE_INTENSITY_BOOST
  }
  return snapshots
}

/** Restore original emissive from snapshots */
function restoreEmissive(snapshots: MaterialSnapshot[]): void {
  for (const { material, emissive, emissiveIntensity } of snapshots) {
    material.emissive.copy(emissive)
    material.emissiveIntensity = emissiveIntensity
  }
}

// ─── ObjectTooltip ────────────────────────────────────────────────────────────

function ObjectTooltip({
  nameKey,
  descriptionKey,
  visible
}: {
  nameKey: string
  descriptionKey: string
  visible: boolean
}) {
  const { t } = useTranslation()
  const [show, setShow] = useState(false)
  const timerRef = useRef<ReturnType<typeof setTimeout>>(null)

  useEffect(() => {
    if (visible) {
      timerRef.current = setTimeout(() => setShow(true), TOOLTIP_DELAY_MS)
    } else {
      if (timerRef.current) clearTimeout(timerRef.current)
      setShow(false)
    }
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current)
    }
  }, [visible])

  if (!show) return null

  return (
    <Html position={[0, 0.15, 0]} center distanceFactor={8} style={{ pointerEvents: 'none' }}>
      <div
        style={{
          background: 'rgba(0,0,0,0.75)',
          color: '#fff',
          padding: '4px 10px',
          borderRadius: 6,
          fontSize: 12,
          whiteSpace: 'nowrap',
          fontFamily: 'system-ui, sans-serif',
          lineHeight: 1.4
        }}>
        <div style={{ fontWeight: 600 }}>{t(nameKey)}</div>
        <div style={{ opacity: 0.7, fontSize: 11 }}>{t(descriptionKey)}</div>
      </div>
    </Html>
  )
}

// ─── InteractiveObject ────────────────────────────────────────────────────────

export function InteractiveObject({ children, nameKey, descriptionKey, onClickAction }: InteractiveObjectProps) {
  const { reducedMotion } = usePerformanceLevel()
  const groupRef = useRef<THREE.Group>(null!)
  const [tooltipVisible, setTooltipVisible] = useState(false)

  // Store original emissive snapshots while highlighted
  const emissiveSnapshots = useRef<MaterialSnapshot[]>([])

  // Bounce animation state (useFrame-driven)
  const bounceStartRef = useRef<number | null>(null)

  /** Drive bounce animation inside R3F render loop */
  useFrame(() => {
    if (bounceStartRef.current === null) return
    const elapsed = performance.now() - bounceStartRef.current
    const progress = Math.min(elapsed / BOUNCE_DURATION_MS, 1)

    const scaleValue = 1 + (CLICK_SCALE - 1) * Math.sin(progress * Math.PI)
    if (groupRef.current) groupRef.current.scale.setScalar(scaleValue)

    if (progress >= 1) {
      if (groupRef.current) groupRef.current.scale.setScalar(1)
      bounceStartRef.current = null
    }
  })

  /** Start bounce — records start timestamp, useFrame handles the rest */
  const startBounce = useCallback(() => {
    if (reducedMotion) return
    bounceStartRef.current = performance.now()
  }, [reducedMotion])

  /** Cancel in-flight bounce and reset scale */
  const cancelBounce = useCallback(() => {
    bounceStartRef.current = null
    if (groupRef.current?.scale) {
      groupRef.current.scale.setScalar(1)
    }
  }, [])

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      bounceStartRef.current = null
      // Restore any lingering emissive changes
      if (emissiveSnapshots.current.length > 0) {
        restoreEmissive(emissiveSnapshots.current)
        emissiveSnapshots.current = []
      }
    }
  }, [])

  const handlePointerOver = useCallback(() => {
    setTooltipVisible(true)
    if (!reducedMotion && groupRef.current) {
      groupRef.current.scale.setScalar(HOVER_SCALE)
      emissiveSnapshots.current = applyEmissiveHighlight(groupRef.current)
    }
    document.body.style.cursor = 'pointer'
  }, [reducedMotion])

  const handlePointerOut = useCallback(() => {
    setTooltipVisible(false)
    if (!reducedMotion && groupRef.current) {
      groupRef.current.scale.setScalar(1)
      restoreEmissive(emissiveSnapshots.current)
      emissiveSnapshots.current = []
    }
    document.body.style.cursor = 'auto'
  }, [reducedMotion])

  const handleClick = useCallback(() => {
    onClickAction?.()
    cancelBounce()
    startBounce()
  }, [onClickAction, cancelBounce, startBounce])

  // ─── Keyboard accessibility handlers ─────────────────────────────

  const handleFocus = useCallback(() => {
    setTooltipVisible(true)
    if (!reducedMotion && groupRef.current) {
      groupRef.current.scale.setScalar(HOVER_SCALE)
      emissiveSnapshots.current = applyEmissiveHighlight(groupRef.current)
    }
    document.body.style.cursor = 'pointer'
  }, [reducedMotion])

  const handleBlur = useCallback(() => {
    setTooltipVisible(false)
    if (!reducedMotion && groupRef.current) {
      groupRef.current.scale.setScalar(1)
      restoreEmissive(emissiveSnapshots.current)
      emissiveSnapshots.current = []
    }
    document.body.style.cursor = 'auto'
  }, [reducedMotion])

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        onClickAction?.()
        cancelBounce()
        startBounce()
      }
    },
    [onClickAction, cancelBounce, startBounce]
  )

  const { t } = useTranslation()

  return (
    <group ref={groupRef} onPointerOver={handlePointerOver} onPointerOut={handlePointerOut} onClick={handleClick}>
      {children}
      <ObjectTooltip nameKey={nameKey} descriptionKey={descriptionKey} visible={tooltipVisible} />
      {/* Hidden ARIA button for keyboard/screen-reader accessibility */}
      <Html style={{ pointerEvents: 'none' }}>
        <button
          aria-label={t(nameKey)}
          onFocus={handleFocus}
          onBlur={handleBlur}
          onKeyDown={handleKeyDown}
          style={{
            position: 'absolute',
            width: '1px',
            height: '1px',
            overflow: 'hidden',
            clip: 'rect(0, 0, 0, 0)',
            whiteSpace: 'nowrap',
            border: 'none',
            padding: 0,
            margin: 0
          }}
          type="button"
        />
      </Html>
    </group>
  )
}
