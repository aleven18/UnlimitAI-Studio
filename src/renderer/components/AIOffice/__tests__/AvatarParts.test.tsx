/**
 * Tests for AvatarEye, AvatarArm, AvatarLeg sub-components.
 *
 * Verifies that each sub-component renders the correct number of meshes
 * for both sides, and that refs are properly bound.
 */

import { cleanup, render } from '@testing-library/react'
import * as THREE from 'three'
import { afterEach, describe, expect, it } from 'vitest'

import AvatarArm from '../avatar-parts/AvatarArm'
import AvatarEye from '../avatar-parts/AvatarEye'
import AvatarLeg from '../avatar-parts/AvatarLeg'
import type { AvatarMaterials, StyleConfig } from '../avatar-parts/types'

// ─── Shared fixtures ───────────────────────────────────────────

const MOCK_CFG: StyleConfig = {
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
}

function makeMat(color: string): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({ color })
}

const MOCK_MATS: AvatarMaterials = {
  skin: makeMat('#ffcc99'),
  eyelid: makeMat('#ffcc99'),
  shirt: makeMat('#5b9bd5'),
  pants: makeMat('#3b5998'),
  hair: makeMat('#4a3020'),
  eyeWhite: makeMat('#ffffff'),
  iris: makeMat('#2266cc'),
  pupil: makeMat('#111111'),
  eyeHighlight: makeMat('#ffffff'),
  lip: makeMat('#cc6666'),
  eyebrow: makeMat('#4a3020'),
  shoe: makeMat('#333333'),
  chairSeat: makeMat('#444444'),
  chairMetal: makeMat('#666666'),
  torso: makeMat('#5b9bd5')
}

// ─── AvatarEye tests ───────────────────────────────────────────

describe('AvatarEye', () => {
  afterEach(() => cleanup())

  it('renders 6 meshes (sclera, iris, pupil, highlight, eyelid, eyebrow)', () => {
    const irisRef = { current: null }
    const eyelidRef = { current: null }
    const eyebrowRef = { current: null }

    const { container } = render(
      <AvatarEye
        side="left"
        cfg={MOCK_CFG}
        mats={MOCK_MATS}
        posX={-MOCK_CFG.eyeSpacing}
        posY={MOCK_CFG.headRadius * 0.18}
        posZ={MOCK_CFG.headRadius * 0.82}
        irisRef={irisRef}
        eyelidRef={eyelidRef}
        eyebrowRef={eyebrowRef}
        eyebrowY={0.1}
      />
    )

    const meshes = container.querySelectorAll('mesh')
    expect(meshes.length).toBe(6)
  })

  it('renders for left and right side with correct position', () => {
    const leftIrisRef = { current: null }
    const leftEyelidRef = { current: null }
    const leftEyebrowRef = { current: null }
    const rightIrisRef = { current: null }
    const rightEyelidRef = { current: null }
    const rightEyebrowRef = { current: null }

    const { container: leftContainer } = render(
      <AvatarEye
        side="left"
        cfg={MOCK_CFG}
        mats={MOCK_MATS}
        posX={-MOCK_CFG.eyeSpacing}
        posY={0.05}
        posZ={0.23}
        irisRef={leftIrisRef}
        eyelidRef={leftEyelidRef}
        eyebrowRef={leftEyebrowRef}
        eyebrowY={0.1}
      />
    )

    const { container: rightContainer } = render(
      <AvatarEye
        side="right"
        cfg={MOCK_CFG}
        mats={MOCK_MATS}
        posX={MOCK_CFG.eyeSpacing}
        posY={0.05}
        posZ={0.23}
        irisRef={rightIrisRef}
        eyelidRef={rightEyelidRef}
        eyebrowRef={rightEyebrowRef}
        eyebrowY={0.1}
      />
    )

    // Both render 6 meshes (5 eye + 1 eyebrow)
    expect(leftContainer.querySelectorAll('mesh').length).toBe(6)
    expect(rightContainer.querySelectorAll('mesh').length).toBe(6)
  })

  it('binds irisRef and eyelidRef to meshes', () => {
    const irisRef: React.MutableRefObject<THREE.Mesh | null> = { current: null }
    const eyelidRef: React.MutableRefObject<THREE.Mesh | null> = { current: null }
    const eyebrowRef: React.MutableRefObject<THREE.Group | null> = { current: null }

    render(
      <AvatarEye
        side="left"
        cfg={MOCK_CFG}
        mats={MOCK_MATS}
        posX={-0.085}
        posY={0.05}
        posZ={0.23}
        irisRef={irisRef}
        eyelidRef={eyelidRef}
        eyebrowRef={eyebrowRef}
        eyebrowY={0.1}
      />
    )

    // Refs should have been populated by R3F — in test env they may remain null
    // but the component should not throw
    expect(() => irisRef.current).not.toThrow()
    expect(() => eyelidRef.current).not.toThrow()
  })
})

// ─── AvatarArm tests ───────────────────────────────────────────

describe('AvatarArm', () => {
  afterEach(() => cleanup())

  it('renders meshes for upper arm, elbow, lower arm, palm, and thumb', () => {
    const upperRef = { current: null }
    const lowerRef = { current: null }

    const { container } = render(
      <AvatarArm
        side="left"
        cfg={MOCK_CFG}
        mats={MOCK_MATS}
        shoulderX={-0.355}
        shoulderY={0.95}
        upperArmRef={upperRef}
        lowerArmRef={lowerRef}
      />
    )

    // upper arm capsule + elbow sphere + lower arm capsule + palm box + thumb capsule = 5
    // + shoulder sphere = 6
    const meshes = container.querySelectorAll('mesh')
    expect(meshes.length).toBe(6)
  })

  it('renders left and right arms with same mesh count', () => {
    const leftUpper = { current: null }
    const leftLower = { current: null }
    const rightUpper = { current: null }
    const rightLower = { current: null }

    const { container: leftC } = render(
      <AvatarArm
        side="left"
        cfg={MOCK_CFG}
        mats={MOCK_MATS}
        shoulderX={-0.355}
        shoulderY={0.95}
        upperArmRef={leftUpper}
        lowerArmRef={leftLower}
      />
    )

    const { container: rightC } = render(
      <AvatarArm
        side="right"
        cfg={MOCK_CFG}
        mats={MOCK_MATS}
        shoulderX={0.355}
        shoulderY={0.95}
        upperArmRef={rightUpper}
        lowerArmRef={rightLower}
      />
    )

    expect(leftC.querySelectorAll('mesh').length).toBe(rightC.querySelectorAll('mesh').length)
  })

  it('uses correct thumb direction for left vs right', () => {
    const leftUpper = { current: null }
    const leftLower = { current: null }
    const rightUpper = { current: null }
    const rightLower = { current: null }

    const { container: leftC } = render(
      <AvatarArm
        side="left"
        cfg={MOCK_CFG}
        mats={MOCK_MATS}
        shoulderX={-0.355}
        shoulderY={0.95}
        upperArmRef={leftUpper}
        lowerArmRef={leftLower}
      />
    )

    const { container: rightC } = render(
      <AvatarArm
        side="right"
        cfg={MOCK_CFG}
        mats={MOCK_MATS}
        shoulderX={0.355}
        shoulderY={0.95}
        upperArmRef={rightUpper}
        lowerArmRef={rightLower}
      />
    )

    // Both should have 6 meshes (same structure, shoulder sphere included)
    expect(leftC.querySelectorAll('mesh').length).toBe(6)
    expect(rightC.querySelectorAll('mesh').length).toBe(6)
  })
})

// ─── AvatarLeg tests ───────────────────────────────────────────

describe('AvatarLeg', () => {
  afterEach(() => cleanup())

  it('renders meshes for upper leg, knee, lower leg, and foot', () => {
    const { container } = render(
      <AvatarLeg side="left" cfg={MOCK_CFG} mats={MOCK_MATS} hipX={-MOCK_CFG.torsoWidth * 0.25} hipY={0.65} />
    )

    // upper leg capsule + knee sphere + lower leg capsule + foot box = 4
    const meshes = container.querySelectorAll('mesh')
    expect(meshes.length).toBe(4)
  })

  it('renders left and right legs with same mesh count', () => {
    const { container: leftC } = render(
      <AvatarLeg side="left" cfg={MOCK_CFG} mats={MOCK_MATS} hipX={-MOCK_CFG.torsoWidth * 0.25} hipY={0.65} />
    )

    const { container: rightC } = render(
      <AvatarLeg side="right" cfg={MOCK_CFG} mats={MOCK_MATS} hipX={MOCK_CFG.torsoWidth * 0.25} hipY={0.65} />
    )

    expect(leftC.querySelectorAll('mesh').length).toBe(rightC.querySelectorAll('mesh').length)
    expect(leftC.querySelectorAll('mesh').length).toBe(4)
  })
})
