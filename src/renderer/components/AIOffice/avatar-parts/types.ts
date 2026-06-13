import type * as THREE from 'three'

/** Style configuration — a slice of the full STYLES map from Avatar.tsx */
export interface StyleConfig {
  headRadius: number
  torsoHeight: number
  torsoWidth: number
  neckHeight: number
  neckRadius: number
  upperArmLen: number
  lowerArmLen: number
  armRadius: number
  handSize: number
  thumbRadius: number
  upperLegLen: number
  lowerLegLen: number
  legRadius: number
  eyeRadius: number
  irisRadius: number
  eyeSpacing: number
  mouthRadius: number
  earScale: [number, number, number]
  colors: {
    skin: string
    shirt: string
    shirtPattern: string
    pants: string
    hair: string
    iris: string
    lips: string
  }
  patternType: 'stripes' | 'grid' | 'solid'
}

/** Material collection — a slice of the mats object from Avatar.tsx */
export interface AvatarMaterials {
  skin: THREE.MeshPhysicalMaterial
  eyelid: THREE.MeshPhysicalMaterial
  shirt: THREE.MeshPhysicalMaterial
  pants: THREE.MeshPhysicalMaterial
  hair: THREE.MeshPhysicalMaterial
  eyeWhite: THREE.MeshPhysicalMaterial
  iris: THREE.MeshPhysicalMaterial
  pupil: THREE.MeshPhysicalMaterial
  eyeHighlight: THREE.MeshPhysicalMaterial
  lip: THREE.MeshPhysicalMaterial
  eyebrow: THREE.MeshPhysicalMaterial
  shoe: THREE.MeshPhysicalMaterial
  chairSeat: THREE.MeshPhysicalMaterial
  chairMetal: THREE.MeshPhysicalMaterial
  torso: THREE.MeshPhysicalMaterial
}

export type Side = 'left' | 'right'
