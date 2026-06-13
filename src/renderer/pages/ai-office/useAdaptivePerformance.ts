import { useRef, useState } from 'react'

/** Performance level controlled by adaptive degradation */
export type PerformanceLevel = 'high' | 'medium' | 'low'

export interface AdaptivePerformanceOptions {
  /** High FPS threshold (full recovery). Default: 45 */
  highThreshold?: number
  /** Medium FPS threshold (partial recovery). Default: 35 */
  mediumThreshold?: number
  /** Low FPS threshold (downgrade trigger). Default: 30 */
  lowThreshold?: number
  /** Very low FPS threshold (aggressive downgrade). Default: 20 */
  veryLowThreshold?: number
  /** Cooldown between level changes (ms). Default: 5000 */
  downgradeCooldown?: number
  /** Sustained low FPS before downgrade (ms). Default: 3000 */
  downgradeDelay?: number
  /** Sustained good FPS before recovery (ms). Default: 5000 */
  recoveryDelay?: number
}

/** Internal timing state for the degradation state machine */
interface TimingState {
  lowFpsStart: number | null
  veryLowFpsStart: number | null
  recoveryStart: number | null
  lastLevelChange: number
  lastProcessedTime: number
}

/**
 * Adaptive performance degradation hook.
 *
 * Takes the current FPS reading and returns the appropriate performance level.
 * Uses React's "state update during render" pattern for synchronous processing:
 * when fpsValue changes, the level is computed immediately in the render path.
 *
 * The state machine implements step-by-step downgrade/recovery with configurable
 * thresholds and cooldowns to prevent rapid oscillation.
 */
export default function useAdaptivePerformance(
  fpsValue: number,
  options?: AdaptivePerformanceOptions
): PerformanceLevel {
  const highThreshold = options?.highThreshold ?? 45
  const mediumThreshold = options?.mediumThreshold ?? 35
  const lowThreshold = options?.lowThreshold ?? 30
  const veryLowThreshold = options?.veryLowThreshold ?? 20
  const downgradeCooldown = options?.downgradeCooldown ?? 5000
  const downgradeDelay = options?.downgradeDelay ?? 3000
  const recoveryDelay = options?.recoveryDelay ?? 5000

  const [level, setLevel] = useState<PerformanceLevel>('high')

  const timingRef = useRef<TimingState>({
    lowFpsStart: null,
    veryLowFpsStart: null,
    recoveryStart: null,
    lastLevelChange: 0,
    lastProcessedTime: 0
  })

  // Process FPS value on each render (React "adjusting state during render" pattern).
  // The timing refs ensure idempotency — re-processing the same FPS at the same
  // tick produces no state change, while advancing time correctly accumulates durations.
  const now = performance.now()
  // Skip if no time has passed since last processing (prevents cascading in same tick)
  if (now > timingRef.current.lastProcessedTime) {
    timingRef.current.lastProcessedTime = now
    const t = timingRef.current
    const timeSinceLastChange = now - t.lastLevelChange

    let newLevel: PerformanceLevel = level

    if (fpsValue >= highThreshold) {
      // Full recovery: FPS healthy — recover any degraded state to high
      if (t.recoveryStart === null) t.recoveryStart = now
      t.lowFpsStart = null
      t.veryLowFpsStart = null
      if (now - t.recoveryStart >= recoveryDelay && timeSinceLastChange >= downgradeCooldown && level !== 'high') {
        newLevel = 'high'
      }
    } else if (fpsValue >= mediumThreshold) {
      // Partial recovery: medium → high, or low → medium (step-by-step)
      if (t.recoveryStart === null) t.recoveryStart = now
      t.lowFpsStart = null
      t.veryLowFpsStart = null
      if (now - t.recoveryStart >= recoveryDelay && timeSinceLastChange >= downgradeCooldown) {
        if (level === 'medium') {
          newLevel = 'high'
        } else if (level === 'low') {
          newLevel = 'medium'
        }
      }
    } else if (fpsValue >= lowThreshold) {
      // Minimal recovery: low → medium only
      if (t.recoveryStart === null) t.recoveryStart = now
      t.lowFpsStart = null
      t.veryLowFpsStart = null
      if (now - t.recoveryStart >= recoveryDelay && timeSinceLastChange >= downgradeCooldown && level === 'low') {
        newLevel = 'medium'
      }
    } else {
      // FPS below lowThreshold: downgrade territory
      t.recoveryStart = null
      if (t.lowFpsStart === null) t.lowFpsStart = now
      if (now - t.lowFpsStart >= downgradeDelay && timeSinceLastChange >= downgradeCooldown && level === 'high') {
        newLevel = 'medium'
      }
      if (fpsValue < veryLowThreshold) {
        if (t.veryLowFpsStart === null) t.veryLowFpsStart = now
        if (now - t.veryLowFpsStart >= recoveryDelay && timeSinceLastChange >= downgradeCooldown && level !== 'low') {
          newLevel = 'low'
        }
      }
    }

    if (newLevel !== level) {
      t.lastLevelChange = now
      setLevel(newLevel)
    }
  }

  return level
}
