/**
 * Animation state machine for AI Office avatar.
 *
 * States: idle, talking, working, resting
 * Transitions use easing-based blending with configurable durations.
 * Supports overlay animations (e.g., blink on top of working).
 * Provides secondary motion: breathing, blinking, weight shift, finger tremor.
 */

import { mulberry32 } from './DeterministicRandom'
import { clamp, easeInOutCubic, easeInOutQuad, lerp } from './Easing'
import { Spring } from './Spring'

// ─── Types ─────────────────────────────────────────────────────────

export type AnimationState = 'idle' | 'talking' | 'working' | 'resting'

export type AnimationEvent =
  | { type: 'START_TALKING' }
  | { type: 'STOP_TALKING' }
  | { type: 'START_WORKING' }
  | { type: 'STOP_WORKING' }
  | { type: 'START_RESTING' }
  | { type: 'STOP_RESTING' }

export type OverlayType = 'blink' | 'deepBreath' | 'lookAround' | 'think'

/** Callback fired when a state transition completes. */
export type AnimationCompleteCallback = (from: AnimationState, to: AnimationState) => void

/** Pose snapshot — all animatable properties of the avatar. */
export interface AvatarPose {
  // Root body
  bodyPosY: number
  bodyRotX: number
  bodyRotY: number
  bodyRotZ: number

  // Head
  headRotX: number
  headRotY: number
  headRotZ: number

  // Arms
  leftArmRotX: number
  rightArmRotX: number

  // Mouth
  mouthScaleY: number
}

/** Transition duration config between states. */
export type TransitionDurations = Record<string, number>

// ─── Constants ─────────────────────────────────────────────────────

const DEFAULT_TRANSITION_DURATIONS: TransitionDurations = {
  'idle->talking': 0.3,
  'talking->idle': 0.3,
  'idle->working': 0.5,
  'working->idle': 0.5,
  'idle->resting': 0.4,
  'resting->idle': 0.4,
  'talking->working': 0.4,
  'working->talking': 0.3,
  'talking->resting': 0.4,
  'resting->talking': 0.3,
  'working->resting': 0.4,
  'resting->working': 0.5
}

/** Base poses for each animation state. */
const STATE_POSES: Record<AnimationState, AvatarPose> = {
  idle: {
    bodyPosY: 0,
    bodyRotX: 0,
    bodyRotY: 0,
    bodyRotZ: 0,
    headRotX: 0,
    headRotY: 0,
    headRotZ: 0,
    leftArmRotX: 0,
    rightArmRotX: 0,
    mouthScaleY: 0.3
  },
  talking: {
    bodyPosY: 0.02,
    bodyRotX: 0.05,
    bodyRotY: 0,
    bodyRotZ: 0,
    headRotX: -0.05,
    headRotY: 0,
    headRotZ: 0,
    leftArmRotX: -0.3,
    rightArmRotX: -0.5,
    mouthScaleY: 0.3
  },
  working: {
    bodyPosY: 0,
    bodyRotX: 0.02,
    bodyRotY: 0,
    bodyRotZ: 0,
    headRotX: -0.15,
    headRotY: 0,
    headRotZ: 0,
    leftArmRotX: -0.8,
    rightArmRotX: -0.8,
    mouthScaleY: 0.3
  },
  resting: {
    bodyPosY: 0,
    bodyRotX: 0.12,
    bodyRotY: 0,
    bodyRotZ: 0,
    headRotX: 0.12,
    headRotY: 0,
    headRotZ: 0,
    leftArmRotX: 0.3,
    rightArmRotX: 0.3,
    mouthScaleY: 0.3
  }
}

// ─── Transition Table ──────────────────────────────────────────────

interface Transition {
  from: AnimationState
  event: AnimationEvent['type']
  to: AnimationState
}

const TRANSITIONS: Transition[] = [
  { from: 'idle', event: 'START_TALKING', to: 'talking' },
  { from: 'talking', event: 'STOP_TALKING', to: 'idle' },
  { from: 'working', event: 'START_TALKING', to: 'talking' },
  { from: 'resting', event: 'START_TALKING', to: 'talking' },

  { from: 'idle', event: 'START_WORKING', to: 'working' },
  { from: 'working', event: 'STOP_WORKING', to: 'idle' },
  { from: 'talking', event: 'START_WORKING', to: 'working' },
  { from: 'resting', event: 'START_WORKING', to: 'working' },

  { from: 'idle', event: 'START_RESTING', to: 'resting' },
  { from: 'resting', event: 'STOP_RESTING', to: 'idle' },
  { from: 'talking', event: 'START_RESTING', to: 'resting' },
  { from: 'working', event: 'START_RESTING', to: 'resting' }
]

// ─── AnimationBlender ──────────────────────────────────────────────

/**
 * Manages smooth transitions between animation states using easing-based
 * interpolation of pose properties.
 */
export class AnimationBlender {
  private fromPose: AvatarPose
  private toPose: AvatarPose
  private elapsed = 0
  private duration: number
  private active = false
  private fromState: AnimationState
  private toState: AnimationState
  private onComplete: AnimationCompleteCallback | null = null

  constructor(
    initialState: AnimationState,
    private durations: TransitionDurations = DEFAULT_TRANSITION_DURATIONS
  ) {
    this.fromPose = { ...STATE_POSES[initialState] }
    this.toPose = { ...STATE_POSES[initialState] }
    this.fromState = initialState
    this.toState = initialState
    this.duration = 0
  }

  /** Start a blended transition to a new state. */
  startTransition(from: AnimationState, to: AnimationState, callback?: AnimationCompleteCallback): void {
    this.fromPose = { ...this.getCurrentPose() }
    this.toPose = { ...STATE_POSES[to] }
    this.fromState = from
    this.toState = to
    this.elapsed = 0
    this.duration = this.durations[`${from}->${to}`] ?? 0.3
    this.active = true
    this.onComplete = callback ?? null
  }

  /** Advance the blend by delta seconds. */
  update(delta: number): void {
    if (!this.active) return
    this.elapsed += delta
    if (this.elapsed >= this.duration) {
      this.elapsed = this.duration
      this.active = false
      this.fromPose = { ...this.toPose }
      if (this.onComplete) {
        this.onComplete(this.fromState, this.toState)
      }
    }
  }

  /** Get the current interpolated pose. */
  getCurrentPose(): AvatarPose {
    const t = this.active ? easeInOutCubic(clamp(this.elapsed / this.duration, 0, 1)) : 1
    return {
      bodyPosY: lerp(this.fromPose.bodyPosY, this.toPose.bodyPosY, t),
      bodyRotX: lerp(this.fromPose.bodyRotX, this.toPose.bodyRotX, t),
      bodyRotY: lerp(this.fromPose.bodyRotY, this.toPose.bodyRotY, t),
      bodyRotZ: lerp(this.fromPose.bodyRotZ, this.toPose.bodyRotZ, t),
      headRotX: lerp(this.fromPose.headRotX, this.toPose.headRotX, t),
      headRotY: lerp(this.fromPose.headRotY, this.toPose.headRotY, t),
      headRotZ: lerp(this.fromPose.headRotZ, this.toPose.headRotZ, t),
      leftArmRotX: lerp(this.fromPose.leftArmRotX, this.toPose.leftArmRotX, t),
      rightArmRotX: lerp(this.fromPose.rightArmRotX, this.toPose.rightArmRotX, t),
      mouthScaleY: lerp(this.fromPose.mouthScaleY, this.toPose.mouthScaleY, t)
    }
  }

  /** Whether a transition is in progress. */
  isTransitioning(): boolean {
    return this.active
  }

  /** Get blend progress 0..1. */
  getProgress(): number {
    if (!this.active) return 1
    return clamp(this.elapsed / this.duration, 0, 1)
  }
}

// ─── SecondaryMotion ───────────────────────────────────────────────

/** Configuration for secondary motion channels. */
export interface SecondaryMotionConfig {
  /** Breathing: sine frequency in Hz (default 0.8). */
  breathingHz: number
  /** Breathing: amplitude range [min, max] (default [0.01, 0.02]). */
  breathingAmplitude: [number, number]
  /** Blink: interval range [min, max] seconds (default [3, 6]). */
  blinkInterval: [number, number]
  /** Blink: duration in seconds (default 0.15). */
  blinkDuration: number
  /** Weight shift: interval range [min, max] seconds (default [5, 8]). */
  weightShiftInterval: [number, number]
  /** Weight shift: amplitude (default 0.03). */
  weightShiftAmplitude: number
  /** Finger tremor: amplitude for working state (default 0.05). */
  fingerTremorAmplitude: number
}

const DEFAULT_SECONDARY_CONFIG: SecondaryMotionConfig = {
  breathingHz: 0.8,
  breathingAmplitude: [0.01, 0.02],
  blinkInterval: [3, 6],
  blinkDuration: 0.15,
  weightShiftInterval: [5, 8],
  weightShiftAmplitude: 0.03,
  fingerTremorAmplitude: 0.05
}

/** Secondary motion output — additive offsets to apply on top of the base pose. */
export interface SecondaryMotionOutput {
  /** Breathing offset on body Y. */
  breathOffset: number
  /** Blink value: 1 = eyes open, 0 = eyes closed. */
  blinkValue: number
  /** Weight shift on body Z rotation (lean left/right). */
  weightShift: number
  /** Finger tremor intensity (0-1), for working state. */
  fingerTremor: number
}

/**
 * Handles secondary motion layers: breathing, blinking, weight shift, finger tremor.
 * These run independently of the state machine and are added on top.
 */
export class SecondaryMotion {
  readonly config: SecondaryMotionConfig

  private time = 0
  private nextBlinkAt = 0
  private blinkTimer = 0
  private isBlinking = false
  private nextWeightShiftAt = 0
  private weightShiftTarget = 0
  private currentWeightShift = 0
  private weightShiftSpring: Spring
  private rand: () => number

  constructor(config: Partial<SecondaryMotionConfig> = {}) {
    this.config = { ...DEFAULT_SECONDARY_CONFIG, ...config }
    this.rand = mulberry32(777)
    this.scheduleNextBlink()
    this.scheduleNextWeightShift()
    this.weightShiftSpring = new Spring(0, {
      stiffness: 20,
      damping: 8,
      mass: 1,
      precision: 0.001
    })
  }

  /** Advance secondary motion by delta seconds. */
  update(delta: number, state: AnimationState): SecondaryMotionOutput {
    this.time += delta

    // Breathing: sinusoidal, amplitude varies slightly over time
    const breathPhase = this.time * this.config.breathingHz * Math.PI * 2
    const breathAmp = lerp(
      this.config.breathingAmplitude[0],
      this.config.breathingAmplitude[1],
      0.5 + 0.5 * Math.sin(this.time * 0.3)
    )
    const breathOffset = Math.sin(breathPhase) * breathAmp

    // Blinking
    if (!this.isBlinking && this.time >= this.nextBlinkAt) {
      this.isBlinking = true
      this.blinkTimer = 0
    }
    let blinkValue = 1
    if (this.isBlinking) {
      this.blinkTimer += delta
      const halfDuration = this.config.blinkDuration / 2
      if (this.blinkTimer < halfDuration) {
        // Closing
        blinkValue = 1 - easeInOutQuad(this.blinkTimer / halfDuration)
      } else if (this.blinkTimer < this.config.blinkDuration) {
        // Opening
        blinkValue = easeInOutQuad((this.blinkTimer - halfDuration) / halfDuration)
      } else {
        blinkValue = 1
        this.isBlinking = false
        this.scheduleNextBlink()
      }
    }

    // Weight shift (idle only)
    if (state === 'idle' && this.time >= this.nextWeightShiftAt) {
      this.weightShiftTarget = (this.rand() - 0.5) * 2 * this.config.weightShiftAmplitude
      this.weightShiftSpring.setTarget(this.weightShiftTarget)
      this.scheduleNextWeightShift()
    } else if (state !== 'idle') {
      this.weightShiftSpring.setTarget(0)
    }
    this.weightShiftSpring.update(delta)
    this.currentWeightShift = this.weightShiftSpring.value

    // Finger tremor (working state only)
    const fingerTremor = state === 'working' ? Math.sin(this.time * 25) * this.config.fingerTremorAmplitude : 0

    return {
      breathOffset,
      blinkValue,
      weightShift: this.currentWeightShift,
      fingerTremor
    }
  }

  /** Get elapsed time (useful for external procedural animation). */
  getTime(): number {
    return this.time
  }

  /** Reset all secondary motion state. */
  reset(): void {
    this.time = 0
    this.isBlinking = false
    this.blinkTimer = 0
    this.weightShiftSpring.reset(0)
    this.scheduleNextBlink()
    this.scheduleNextWeightShift()
  }

  private scheduleNextBlink(): void {
    const [min, max] = this.config.blinkInterval
    this.nextBlinkAt = this.time + min + this.rand() * (max - min)
  }

  private scheduleNextWeightShift(): void {
    const [min, max] = this.config.weightShiftInterval
    this.nextWeightShiftAt = this.time + min + this.rand() * (max - min)
  }
}

// ─── OverlayAnimation ──────────────────────────────────────────────

/** A short-lived animation that plays on top of the current state. */
export class OverlayAnimation {
  private active = false
  private elapsed = 0
  private duration = 0
  private type: OverlayType = 'blink'
  private onComplete: (() => void) | null = null

  /** Trigger an overlay animation. */
  start(type: OverlayType, duration: number, onComplete?: () => void): void {
    this.type = type
    this.duration = duration
    this.elapsed = 0
    this.active = true
    this.onComplete = onComplete ?? null
  }

  /** Advance the overlay by delta seconds. */
  update(delta: number): void {
    if (!this.active) return
    this.elapsed += delta
    if (this.elapsed >= this.duration) {
      this.active = false
      if (this.onComplete) this.onComplete()
    }
  }

  isActive(): boolean {
    return this.active
  }

  getType(): OverlayType | null {
    return this.active ? this.type : null
  }

  getProgress(): number {
    if (!this.active) return 1
    return clamp(this.elapsed / this.duration, 0, 1)
  }
}

// ─── AvatarStateMachine ────────────────────────────────────────────

/**
 * Main animation state machine with blended transitions, secondary motion,
 * overlay animations, and completion callbacks.
 */
export class AvatarStateMachine {
  private state: AnimationState = 'idle'
  readonly blender: AnimationBlender
  readonly secondaryMotion: SecondaryMotion
  readonly overlay: OverlayAnimation
  private completeCallbacks: AnimationCompleteCallback[] = []

  constructor(transitionDurations?: TransitionDurations, secondaryConfig?: Partial<SecondaryMotionConfig>) {
    this.blender = new AnimationBlender('idle', transitionDurations)
    this.secondaryMotion = new SecondaryMotion(secondaryConfig)
    this.overlay = new OverlayAnimation()
  }

  /** Current animation state. */
  getState(): AnimationState {
    return this.state
  }

  /** Send an event to trigger a state transition. */
  send(event: AnimationEvent): AnimationState {
    const transition = TRANSITIONS.find((t) => t.from === this.state && t.event === event.type)
    if (transition) {
      const from = this.state
      this.state = transition.to
      this.blender.startTransition(from, this.state, (f, t) => {
        this.completeCallbacks.forEach((cb) => cb(f, t))
      })
    }
    return this.state
  }

  /** Register a callback fired when any transition completes. */
  onAnimationComplete(callback: AnimationCompleteCallback): void {
    this.completeCallbacks.push(callback)
  }

  /** Remove a previously registered callback. */
  offAnimationComplete(callback: AnimationCompleteCallback): void {
    this.completeCallbacks = this.completeCallbacks.filter((cb) => cb !== callback)
  }

  /**
   * Advance all animation systems by delta seconds.
   * Returns the blended pose with secondary motion applied.
   */
  update(delta: number): AvatarPose & { blinkValue: number; fingerTremor: number } {
    this.blender.update(delta)
    this.overlay.update(delta)
    const secondary = this.secondaryMotion.update(delta, this.state)

    const pose = this.blender.getCurrentPose()

    // Apply secondary motion on top of blended pose
    return {
      ...pose,
      bodyPosY: pose.bodyPosY + secondary.breathOffset,
      bodyRotZ: pose.bodyRotZ + secondary.weightShift,
      blinkValue: secondary.blinkValue,
      fingerTremor: secondary.fingerTremor
    }
  }

  /** Trigger an overlay animation. */
  startOverlay(type: OverlayType, duration: number, onComplete?: () => void): void {
    this.overlay.start(type, duration, onComplete)
  }

  /** Reset everything to idle. */
  reset(): void {
    this.state = 'idle'
    // Re-initialize blender by starting an instant transition to idle
    this.blender.startTransition(this.state, 'idle')
    this.blender.update(Infinity)
    this.secondaryMotion.reset()
    this.overlay.update(Infinity) // Force-complete any active overlay
  }

  /** Whether a state transition is in progress. */
  isTransitioning(): boolean {
    return this.blender.isTransitioning()
  }

  /** Get the current transition progress (0..1, or 1 if not transitioning). */
  getTransitionProgress(): number {
    return this.blender.getProgress()
  }
}
