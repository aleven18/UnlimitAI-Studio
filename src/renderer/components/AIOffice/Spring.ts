/**
 * Damped spring physics for natural bounce/spring animations.
 *
 * Used for hair sway, arm swing, body sway — any motion that should
 * feel physically grounded rather than mathematically interpolated.
 */

import { clamp } from './Easing'

export interface SpringConfig {
  /** Spring stiffness (higher = snappier). Default 120. */
  stiffness: number
  /** Damping ratio (higher = less oscillation). Default 12. */
  damping: number
  /** Mass of the object. Default 1. */
  mass: number
  /** Precision threshold to consider the spring at rest. Default 0.001. */
  precision: number
}

const DEFAULT_CONFIG: SpringConfig = {
  stiffness: 120,
  damping: 12,
  mass: 1,
  precision: 0.001
}

/**
 * A damped harmonic oscillator driven toward a target value.
 *
 * Call `update(delta)` each frame; read `value` for the current position.
 */
export class Spring {
  value: number
  velocity: number
  readonly config: SpringConfig

  private target_: number

  constructor(initialValue = 0, config: Partial<SpringConfig> = {}) {
    this.value = initialValue
    this.target_ = initialValue
    this.velocity = 0
    this.config = { ...DEFAULT_CONFIG, ...config }
  }

  /** Set the target the spring is pulled toward. */
  setTarget(target: number): void {
    this.target_ = target
  }

  /** Read the current target. */
  getTarget(): number {
    return this.target_
  }

  /** Advance the simulation by delta seconds. */
  update(delta: number): void {
    // Clamp delta to avoid instability with large timesteps
    const dt = clamp(delta, 0, 0.064)
    const { stiffness, damping, mass, precision } = this.config

    const displacement = this.value - this.target_
    const springForce = -stiffness * displacement
    const dampingForce = -damping * this.velocity
    const acceleration = (springForce + dampingForce) / mass

    // Semi-implicit Euler integration
    this.velocity += acceleration * dt
    this.value += this.velocity * dt

    // Snap to target when close enough and slow enough
    if (Math.abs(this.velocity) < precision && Math.abs(displacement) < precision) {
      this.value = this.target_
      this.velocity = 0
    }
  }

  /** Whether the spring has settled at its target. */
  isAtRest(): boolean {
    return this.value === this.target_ && this.velocity === 0
  }

  /** Reset to a specific value with zero velocity. */
  reset(value: number): void {
    this.value = value
    this.target_ = value
    this.velocity = 0
  }
}

/**
 * Multi-dimensional spring (e.g., for 3D position or rotation).
 * Each component is an independent spring sharing the same config.
 */
export class SpringVec3 {
  readonly x: Spring
  readonly y: Spring
  readonly z: Spring

  constructor(initial: { x: number; y: number; z: number } = { x: 0, y: 0, z: 0 }, config: Partial<SpringConfig> = {}) {
    this.x = new Spring(initial.x, config)
    this.y = new Spring(initial.y, config)
    this.z = new Spring(initial.z, config)
  }

  setTarget(x: number, y: number, z: number): void {
    this.x.setTarget(x)
    this.y.setTarget(y)
    this.z.setTarget(z)
  }

  update(delta: number): void {
    this.x.update(delta)
    this.y.update(delta)
    this.z.update(delta)
  }

  isAtRest(): boolean {
    return this.x.isAtRest() && this.y.isAtRest() && this.z.isAtRest()
  }

  reset(x: number, y: number, z: number): void {
    this.x.reset(x)
    this.y.reset(y)
    this.z.reset(z)
  }
}
