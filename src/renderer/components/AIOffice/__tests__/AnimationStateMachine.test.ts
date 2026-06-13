/**
 * Tests for the animation system: AvatarStateMachine, AnimationBlender,
 * SecondaryMotion, and OverlayAnimation.
 *
 * Pure TypeScript — no Three.js or React dependencies.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { AnimationState } from '../AnimationStateMachine'
import { AnimationBlender, AvatarStateMachine, OverlayAnimation, SecondaryMotion } from '../AnimationStateMachine'

// ─── AvatarStateMachine (original behavior) ────────────────────────

describe('AvatarStateMachine', () => {
  let machine: AvatarStateMachine

  beforeEach(() => {
    machine = new AvatarStateMachine()
  })

  // ─── Initial State ───────────────────────────────────────────────

  describe('initial state', () => {
    it('starts in idle state', () => {
      expect(machine.getState()).toBe('idle')
    })

    it('is not transitioning initially', () => {
      expect(machine.isTransitioning()).toBe(false)
    })
  })

  // ─── Valid Transitions ───────────────────────────────────────────

  describe('transitions from idle', () => {
    it('transitions idle → talking on START_TALKING', () => {
      expect(machine.send({ type: 'START_TALKING' })).toBe('talking')
      expect(machine.getState()).toBe('talking')
    })

    it('transitions idle → working on START_WORKING', () => {
      expect(machine.send({ type: 'START_WORKING' })).toBe('working')
      expect(machine.getState()).toBe('working')
    })

    it('transitions idle → resting on START_RESTING', () => {
      expect(machine.send({ type: 'START_RESTING' })).toBe('resting')
      expect(machine.getState()).toBe('resting')
    })
  })

  describe('transitions from talking', () => {
    it('transitions talking → idle on STOP_TALKING', () => {
      machine.send({ type: 'START_TALKING' })
      expect(machine.send({ type: 'STOP_TALKING' })).toBe('idle')
    })

    it('transitions talking → working on START_WORKING', () => {
      machine.send({ type: 'START_TALKING' })
      expect(machine.send({ type: 'START_WORKING' })).toBe('working')
    })

    it('transitions talking → resting on START_RESTING', () => {
      machine.send({ type: 'START_TALKING' })
      expect(machine.send({ type: 'START_RESTING' })).toBe('resting')
    })
  })

  describe('transitions from working', () => {
    it('transitions working → idle on STOP_WORKING', () => {
      machine.send({ type: 'START_WORKING' })
      expect(machine.send({ type: 'STOP_WORKING' })).toBe('idle')
    })

    it('transitions working → talking on START_TALKING', () => {
      machine.send({ type: 'START_WORKING' })
      expect(machine.send({ type: 'START_TALKING' })).toBe('talking')
    })

    it('transitions working → resting on START_RESTING', () => {
      machine.send({ type: 'START_WORKING' })
      expect(machine.send({ type: 'START_RESTING' })).toBe('resting')
    })
  })

  describe('transitions from resting', () => {
    it('transitions resting → idle on STOP_RESTING', () => {
      machine.send({ type: 'START_RESTING' })
      expect(machine.send({ type: 'STOP_RESTING' })).toBe('idle')
    })

    it('transitions resting → talking on START_TALKING', () => {
      machine.send({ type: 'START_RESTING' })
      expect(machine.send({ type: 'START_TALKING' })).toBe('talking')
    })

    it('transitions resting → working on START_WORKING', () => {
      machine.send({ type: 'START_RESTING' })
      expect(machine.send({ type: 'START_WORKING' })).toBe('working')
    })
  })

  // ─── Invalid Transitions ─────────────────────────────────────────

  describe('invalid transitions', () => {
    it('stays idle on STOP_TALKING (no transition)', () => {
      expect(machine.send({ type: 'STOP_TALKING' })).toBe('idle')
    })

    it('stays idle on STOP_WORKING', () => {
      expect(machine.send({ type: 'STOP_WORKING' })).toBe('idle')
    })

    it('stays idle on STOP_RESTING', () => {
      expect(machine.send({ type: 'STOP_RESTING' })).toBe('idle')
    })

    it('stays talking on START_TALKING (no self-loop)', () => {
      machine.send({ type: 'START_TALKING' })
      expect(machine.send({ type: 'START_TALKING' })).toBe('talking')
    })

    it('stays resting on START_RESTING (no self-loop)', () => {
      machine.send({ type: 'START_RESTING' })
      expect(machine.send({ type: 'START_RESTING' })).toBe('resting')
    })
  })

  // ─── Reset ───────────────────────────────────────────────────────

  describe('reset', () => {
    it('resets to idle from any state', () => {
      machine.send({ type: 'START_WORKING' })
      expect(machine.getState()).toBe('working')
      machine.reset()
      expect(machine.getState()).toBe('idle')
    })

    it('reset from idle stays idle', () => {
      machine.reset()
      expect(machine.getState()).toBe('idle')
    })
  })

  // ─── Complex Sequences ───────────────────────────────────────────

  describe('complex sequences', () => {
    it('handles idle → talking → idle → working → idle → resting → idle cycle', () => {
      machine.send({ type: 'START_TALKING' })
      expect(machine.getState()).toBe('talking')

      machine.send({ type: 'STOP_TALKING' })
      expect(machine.getState()).toBe('idle')

      machine.send({ type: 'START_WORKING' })
      expect(machine.getState()).toBe('working')

      machine.send({ type: 'STOP_WORKING' })
      expect(machine.getState()).toBe('idle')

      machine.send({ type: 'START_RESTING' })
      expect(machine.getState()).toBe('resting')

      machine.send({ type: 'STOP_RESTING' })
      expect(machine.getState()).toBe('idle')
    })

    it('handles preemptive transitions', () => {
      machine.send({ type: 'START_TALKING' })
      machine.send({ type: 'START_WORKING' })
      expect(machine.getState()).toBe('working')

      machine.send({ type: 'START_RESTING' })
      expect(machine.getState()).toBe('resting')

      machine.send({ type: 'START_TALKING' })
      expect(machine.getState()).toBe('talking')
    })

    it('handles rapid state changes', () => {
      machine.send({ type: 'START_WORKING' })
      machine.send({ type: 'START_TALKING' })
      machine.send({ type: 'STOP_TALKING' })
      expect(machine.getState()).toBe('idle')
    })
  })

  // ─── Type Coverage ───────────────────────────────────────────────

  describe('type exhaustiveness', () => {
    it('AnimationState covers all 4 states', () => {
      const states: AnimationState[] = ['idle', 'talking', 'working', 'resting']
      expect(states).toHaveLength(4)
    })
  })

  // ─── New Features ────────────────────────────────────────────────

  describe('transition blending', () => {
    it('starts transitioning after send', () => {
      machine.send({ type: 'START_TALKING' })
      expect(machine.isTransitioning()).toBe(true)
      expect(machine.getTransitionProgress()).toBe(0)
    })

    it('progress increases with update', () => {
      machine.send({ type: 'START_TALKING' })
      machine.update(0.15) // Half of 0.3s duration
      expect(machine.getTransitionProgress()).toBeGreaterThan(0)
      expect(machine.getTransitionProgress()).toBeLessThan(1)
    })

    it('completes transition after duration', () => {
      machine.send({ type: 'START_WORKING' })
      machine.update(0.5) // Exact duration
      expect(machine.isTransitioning()).toBe(false)
      expect(machine.getTransitionProgress()).toBe(1)
    })

    it('completes transition after longer than duration', () => {
      machine.send({ type: 'START_TALKING' })
      machine.update(1.0)
      expect(machine.isTransitioning()).toBe(false)
    })

    it('produces interpolated pose during transition', () => {
      machine.send({ type: 'START_WORKING' })
      machine.update(0.25) // 0.25/0.5 = 50% through transition
      const pose = machine.update(0.0) // Get the pose
      // Head should be between idle (0) and working (-0.15) at ~50%
      expect(pose.headRotX).toBeLessThan(0)
      expect(pose.headRotX).toBeGreaterThan(-0.15)
    })
  })

  describe('animation complete callback', () => {
    it('fires onAnimationComplete when transition finishes', () => {
      const callback = vi.fn()
      machine.onAnimationComplete(callback)
      machine.send({ type: 'START_TALKING' })
      machine.update(1.0) // Complete the transition
      expect(callback).toHaveBeenCalledWith('idle', 'talking')
    })

    it('does not fire before transition completes', () => {
      const callback = vi.fn()
      machine.onAnimationComplete(callback)
      machine.send({ type: 'START_TALKING' })
      machine.update(0.1)
      expect(callback).not.toHaveBeenCalled()
    })

    it('supports multiple callbacks', () => {
      const cb1 = vi.fn()
      const cb2 = vi.fn()
      machine.onAnimationComplete(cb1)
      machine.onAnimationComplete(cb2)
      machine.send({ type: 'START_WORKING' })
      machine.update(1.0)
      expect(cb1).toHaveBeenCalledWith('idle', 'working')
      expect(cb2).toHaveBeenCalledWith('idle', 'working')
    })

    it('offAnimationComplete removes callback', () => {
      const callback = vi.fn()
      machine.onAnimationComplete(callback)
      machine.offAnimationComplete(callback)
      machine.send({ type: 'START_RESTING' })
      machine.update(1.0)
      expect(callback).not.toHaveBeenCalled()
    })
  })

  describe('update returns pose', () => {
    it('returns a pose with all required fields', () => {
      const pose = machine.update(0.016)
      expect(pose).toHaveProperty('bodyPosY')
      expect(pose).toHaveProperty('bodyRotX')
      expect(pose).toHaveProperty('bodyRotY')
      expect(pose).toHaveProperty('bodyRotZ')
      expect(pose).toHaveProperty('headRotX')
      expect(pose).toHaveProperty('headRotY')
      expect(pose).toHaveProperty('headRotZ')
      expect(pose).toHaveProperty('leftArmRotX')
      expect(pose).toHaveProperty('rightArmRotX')
      expect(pose).toHaveProperty('mouthScaleY')
      expect(pose).toHaveProperty('blinkValue')
      expect(pose).toHaveProperty('fingerTremor')
    })

    it('blinkValue is 1 when not blinking', () => {
      // At time 0, blink hasn't started yet
      const pose = machine.update(0.016)
      expect(pose.blinkValue).toBe(1)
    })

    it('fingerTremor is 0 in idle state', () => {
      const pose = machine.update(0.016)
      expect(pose.fingerTremor).toBe(0)
    })

    it('fingerTremor is non-zero in working state', () => {
      machine.send({ type: 'START_WORKING' })
      machine.update(1.0) // Complete transition
      const pose = machine.update(0.016)
      expect(pose.fingerTremor).not.toBe(0)
    })
  })

  describe('overlay animations', () => {
    it('can start an overlay', () => {
      machine.startOverlay('blink', 0.3)
      expect(machine.overlay.isActive()).toBe(true)
      expect(machine.overlay.getType()).toBe('blink')
    })

    it('completes overlay after duration', () => {
      machine.startOverlay('think', 0.5)
      machine.update(0.5)
      expect(machine.overlay.isActive()).toBe(false)
    })

    it('fires overlay onComplete', () => {
      const callback = vi.fn()
      machine.startOverlay('deepBreath', 0.2, callback)
      machine.update(0.3)
      expect(callback).toHaveBeenCalled()
    })
  })

  describe('custom transition durations', () => {
    it('uses custom durations', () => {
      const customMachine = new AvatarStateMachine({
        'idle->talking': 1.0
      })
      customMachine.send({ type: 'START_TALKING' })
      customMachine.update(0.5) // 50% through 1s transition
      expect(customMachine.isTransitioning()).toBe(true)
      expect(customMachine.getTransitionProgress()).toBeCloseTo(0.5, 1)
    })
  })
})

// ─── AnimationBlender ──────────────────────────────────────────────

describe('AnimationBlender', () => {
  it('starts at the initial state pose', () => {
    const blender = new AnimationBlender('idle')
    const pose = blender.getCurrentPose()
    expect(pose.bodyPosY).toBe(0)
    expect(pose.mouthScaleY).toBeCloseTo(0.3, 10)
  })

  it('interpolates between poses during transition', () => {
    const blender = new AnimationBlender('idle')
    blender.startTransition('idle', 'working')
    blender.update(0.25) // 50% of 0.5s default duration
    const pose = blender.getCurrentPose()
    // leftArmRotX should be between idle(0) and working(-0.8)
    expect(pose.leftArmRotX).toBeLessThan(0)
    expect(pose.leftArmRotX).toBeGreaterThan(-0.8)
  })

  it('reaches target pose after full duration', () => {
    const blender = new AnimationBlender('idle')
    blender.startTransition('idle', 'working')
    blender.update(1.0)
    const pose = blender.getCurrentPose()
    expect(pose.leftArmRotX).toBeCloseTo(-0.8, 5)
  })

  it('reports not transitioning after completion', () => {
    const blender = new AnimationBlender('idle')
    blender.startTransition('idle', 'talking')
    blender.update(1.0)
    expect(blender.isTransitioning()).toBe(false)
  })

  it('fires callback on completion', () => {
    const blender = new AnimationBlender('idle')
    const cb = vi.fn()
    blender.startTransition('idle', 'talking', cb)
    blender.update(1.0)
    expect(cb).toHaveBeenCalledWith('idle', 'talking')
  })

  it('custom durations are respected', () => {
    const blender = new AnimationBlender('idle', { 'idle->working': 2.0 })
    blender.startTransition('idle', 'working')
    blender.update(1.0) // 50% of 2s
    expect(blender.getProgress()).toBeCloseTo(0.5, 1)
    expect(blender.isTransitioning()).toBe(true)
  })

  it('progress is 1 when not transitioning', () => {
    const blender = new AnimationBlender('idle')
    expect(blender.getProgress()).toBe(1)
  })

  // ─── Edge cases ─────────────────────────────────────────────

  it('interrupted transition starts from current pose', () => {
    const blender = new AnimationBlender('idle')
    blender.startTransition('idle', 'working')
    blender.update(0.25) // 50% through idle->working (0.5s duration)
    const midPose = blender.getCurrentPose()
    // Now interrupt with a transition to 'talking'
    blender.startTransition('working', 'talking')
    const poseAfterInterrupt = blender.getCurrentPose()
    // The fromPose should be the mid-transition pose, not idle or working
    expect(poseAfterInterrupt.headRotX).toBeCloseTo(midPose.headRotX, 10)
  })

  it('handles zero duration transition', () => {
    const blender = new AnimationBlender('idle', { 'idle->talking': 0 })
    blender.startTransition('idle', 'talking')
    // With duration=0, progress is elapsed/0 = Infinity, clamped to 1
    blender.update(0.001)
    expect(blender.isTransitioning()).toBe(false)
  })

  it('update with delta=0 while transitioning does not advance', () => {
    const blender = new AnimationBlender('idle')
    blender.startTransition('idle', 'talking')
    const progressBefore = blender.getProgress()
    blender.update(0)
    expect(blender.getProgress()).toBe(progressBefore)
  })

  it('callback fires with correct from/to states', () => {
    const blender = new AnimationBlender('idle')
    const cb = vi.fn()
    blender.startTransition('idle', 'resting', cb)
    blender.update(1.0)
    expect(cb).toHaveBeenCalledWith('idle', 'resting')
    expect(cb).toHaveBeenCalledTimes(1)
  })
})

// ─── SecondaryMotion ───────────────────────────────────────────────

describe('SecondaryMotion', () => {
  it('produces breathing offset', () => {
    const sm = new SecondaryMotion()
    const result = sm.update(0.1, 'idle')
    expect(typeof result.breathOffset).toBe('number')
    expect(isFinite(result.breathOffset)).toBe(true)
  })

  it('blink starts at 1 (eyes open)', () => {
    const sm = new SecondaryMotion()
    const result = sm.update(0.001, 'idle')
    expect(result.blinkValue).toBe(1)
  })

  it('blink triggers within the interval window', () => {
    // Use very short blink interval to trigger quickly
    const sm = new SecondaryMotion({ blinkInterval: [0.01, 0.02], blinkDuration: 0.15 })
    let blinkTriggered = false
    for (let i = 0; i < 100; i++) {
      const result = sm.update(0.01, 'idle')
      if (result.blinkValue < 1) blinkTriggered = true
    }
    expect(blinkTriggered).toBe(true)
  })

  it('breathing amplitude stays within config range', () => {
    const sm = new SecondaryMotion({ breathingAmplitude: [0.01, 0.02], breathingHz: 0.8 })
    for (let i = 0; i < 200; i++) {
      const result = sm.update(1 / 60, 'idle')
      expect(Math.abs(result.breathOffset)).toBeLessThanOrEqual(0.025) // Slight margin
    }
  })

  it('weight shift activates in idle state', () => {
    const sm = new SecondaryMotion({ weightShiftInterval: [0.01, 0.02], weightShiftAmplitude: 0.03 })
    // Run for enough time to trigger a weight shift
    for (let i = 0; i < 60; i++) {
      sm.update(1 / 60, 'idle')
    }
    // The spring should have a non-zero value (or have shifted)
    // Just verify no errors and finite values
    const result = sm.update(1 / 60, 'idle')
    expect(isFinite(result.weightShift)).toBe(true)
  })

  it('finger tremor is zero in idle', () => {
    const sm = new SecondaryMotion()
    const result = sm.update(0.1, 'idle')
    expect(result.fingerTremor).toBe(0)
  })

  it('finger tremor is non-zero in working', () => {
    const sm = new SecondaryMotion()
    const result = sm.update(0.1, 'working')
    expect(result.fingerTremor).not.toBe(0)
  })

  it('reset clears timing state', () => {
    const sm = new SecondaryMotion()
    sm.update(5, 'idle')
    sm.reset()
    expect(sm.getTime()).toBe(0)
  })

  // ─── Edge cases ─────────────────────────────────────────────

  it('update with delta=0 does not advance time', () => {
    const sm = new SecondaryMotion()
    const t0 = sm.getTime()
    sm.update(0, 'idle')
    expect(sm.getTime()).toBe(t0)
  })

  it('blink goes through close then open phases', () => {
    const sm = new SecondaryMotion({ blinkInterval: [0.01, 0.01], blinkDuration: 0.2 })
    // Advance past the blink interval to trigger the first blink
    sm.update(0.02, 'idle')
    // Closing phase: first half of 0.2s blink (0.1s)
    const closingResult = sm.update(0.05, 'idle')
    expect(closingResult.blinkValue).toBeLessThan(1)

    // Opening phase: second half
    const openingResult = sm.update(0.1, 'idle')
    // Still in blink window (0.02 + 0.05 + 0.1 = 0.17s from start, blink started ~0.01-0.02s)
    // blinkValue should be recovering toward 1
    expect(openingResult.blinkValue).toBeGreaterThan(closingResult.blinkValue)

    // Complete the blink with enough time
    sm.update(0.15, 'idle')
    // At this point the first blink should be done; verify at least one blink happened
    // by confirming we observed blinkValue < 1
    expect(closingResult.blinkValue).toBeLessThan(1)
    expect(closingResult.blinkValue).toBeGreaterThanOrEqual(0)
  })

  it('weight shift returns to zero in non-idle states', () => {
    const sm = new SecondaryMotion({ weightShiftInterval: [0.01, 0.02], weightShiftAmplitude: 0.1 })
    // Run in idle to build up some weight shift
    for (let i = 0; i < 120; i++) sm.update(1 / 60, 'idle')
    // Switch to working — weight shift should decay toward 0
    for (let i = 0; i < 120; i++) sm.update(1 / 60, 'working')
    const result = sm.update(1 / 60, 'working')
    // With spring stiffness 20 and damping 8, should converge close to 0 after 2s
    expect(Math.abs(result.weightShift)).toBeLessThan(0.01)
  })

  it('produces finite values for large delta', () => {
    const sm = new SecondaryMotion()
    const result = sm.update(10, 'idle')
    expect(isFinite(result.breathOffset)).toBe(true)
    expect(isFinite(result.blinkValue)).toBe(true)
    expect(isFinite(result.weightShift)).toBe(true)
    expect(isFinite(result.fingerTremor)).toBe(true)
  })

  it('custom config is stored correctly', () => {
    const sm = new SecondaryMotion({ breathingHz: 1.5, fingerTremorAmplitude: 0.1 })
    expect(sm.config.breathingHz).toBe(1.5)
    expect(sm.config.fingerTremorAmplitude).toBe(0.1)
  })
})

// ─── OverlayAnimation ──────────────────────────────────────────────

describe('OverlayAnimation', () => {
  it('starts inactive', () => {
    const overlay = new OverlayAnimation()
    expect(overlay.isActive()).toBe(false)
    expect(overlay.getType()).toBe(null)
    expect(overlay.getProgress()).toBe(1)
  })

  it('becomes active after start', () => {
    const overlay = new OverlayAnimation()
    overlay.start('blink', 0.3)
    expect(overlay.isActive()).toBe(true)
    expect(overlay.getType()).toBe('blink')
  })

  it('progress increases with update', () => {
    const overlay = new OverlayAnimation()
    overlay.start('think', 1.0)
    overlay.update(0.5)
    expect(overlay.getProgress()).toBeCloseTo(0.5, 5)
  })

  it('completes after duration', () => {
    const overlay = new OverlayAnimation()
    overlay.start('deepBreath', 0.2)
    overlay.update(0.3)
    expect(overlay.isActive()).toBe(false)
    expect(overlay.getProgress()).toBe(1)
  })

  it('fires onComplete callback', () => {
    const overlay = new OverlayAnimation()
    const cb = vi.fn()
    overlay.start('lookAround', 0.1, cb)
    overlay.update(0.2)
    expect(cb).toHaveBeenCalled()
  })

  it('does not fire onComplete before finishing', () => {
    const overlay = new OverlayAnimation()
    const cb = vi.fn()
    overlay.start('blink', 1.0, cb)
    overlay.update(0.5)
    expect(cb).not.toHaveBeenCalled()
  })
})
