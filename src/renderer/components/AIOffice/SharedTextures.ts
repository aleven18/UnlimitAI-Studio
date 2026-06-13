/**
 * Shared procedural texture generators for AIOffice.
 * Eliminates duplicate envMap creation between OfficeRoom and Avatar,
 * and provides a procedural abstract art texture for WallPainting.
 */

import * as THREE from 'three'

import { mulberry32 } from './DeterministicRandom'

// ─── Sky Environment Map ─────────────────────────────────────────────────────

let sharedEnvMap: THREE.Texture | null = null
let sharedEnvMapRefCount = 0

/**
 * Acquire the shared sky envMap texture (reference-counted singleton).
 * Call release() in useEffect cleanup to decrement the ref count.
 * The underlying texture is created lazily and disposed when the last ref is released.
 */
export function acquireSharedEnvMap(): { texture: THREE.Texture; release: () => void } {
  if (!sharedEnvMap) {
    sharedEnvMap = createSkyEnvMap()
  }
  sharedEnvMapRefCount++
  let released = false
  return {
    texture: sharedEnvMap,
    release: () => {
      if (released) return
      released = true
      sharedEnvMapRefCount--
      if (sharedEnvMapRefCount <= 0) {
        sharedEnvMap?.dispose()
        sharedEnvMap = null
        sharedEnvMapRefCount = 0
      }
    }
  }
}

/**
 * Creates a simple gradient sky environment map for reflections.
 * Used by both OfficeRoom (metal/glass materials) and Avatar (eyes/chair).
 * Each call produces a new texture — callers own disposal via useEffect cleanup.
 */
export function createSkyEnvMap(size = 128): THREE.Texture {
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!

  const grad = ctx.createLinearGradient(0, 0, 0, size)
  grad.addColorStop(0, '#87ceeb')
  grad.addColorStop(0.5, '#c8dce8')
  grad.addColorStop(1, '#e8e0d8')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, size, size)

  const tex = new THREE.CanvasTexture(canvas)
  tex.mapping = THREE.EquirectangularReflectionMapping
  return tex
}

// ─── Abstract Art Texture ────────────────────────────────────────────────────

/** Rich palette for procedural abstract art */
const ART_PALETTE = [
  '#e74c3c',
  '#e67e22',
  '#f1c40f',
  '#2ecc71',
  '#1abc9c',
  '#3498db',
  '#9b59b6',
  '#e91e63',
  '#00bcd4',
  '#ff5722',
  '#8bc34a',
  '#ff9800',
  '#673ab7',
  '#009688',
  '#c0392b'
] as const

/**
 * Creates a procedural abstract art texture using deterministic randomness.
 * Generates layered rectangles, circles, and gradient backgrounds
 * reminiscent of modern abstract art.
 * Each call produces a new texture — callers own disposal.
 */
export function createAbstractArtTexture(width = 512, height = 384): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')!

  const rng = mulberry32(42)

  // Background gradient
  const bgGrad = ctx.createLinearGradient(0, 0, width, height)
  bgGrad.addColorStop(0, '#f5e6d3')
  bgGrad.addColorStop(0.5, '#e8ddd0')
  bgGrad.addColorStop(1, '#d4c4b0')
  ctx.fillStyle = bgGrad
  ctx.fillRect(0, 0, width, height)

  // Layer 1: large soft rectangles (washes of color)
  for (let i = 0; i < 5; i++) {
    const x = rng() * width * 0.6
    const y = rng() * height * 0.4
    const w = width * 0.3 + rng() * width * 0.5
    const h = height * 0.2 + rng() * height * 0.5
    ctx.fillStyle = ART_PALETTE[Math.floor(rng() * ART_PALETTE.length)]
    ctx.globalAlpha = 0.15 + rng() * 0.2
    ctx.fillRect(x, y, w, h)
  }

  // Layer 2: medium geometric shapes
  ctx.globalAlpha = 1
  for (let i = 0; i < 8; i++) {
    const x = rng() * width
    const y = rng() * height
    const size = 30 + rng() * 80
    const color = ART_PALETTE[Math.floor(rng() * ART_PALETTE.length)]

    ctx.fillStyle = color
    ctx.globalAlpha = 0.3 + rng() * 0.4

    if (rng() > 0.5) {
      // Rectangle
      ctx.fillRect(x - size / 2, y - size / 2, size, size * (0.5 + rng()))
    } else {
      // Circle
      ctx.beginPath()
      ctx.arc(x, y, size / 2, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  // Layer 3: small accent dots and lines
  for (let i = 0; i < 12; i++) {
    const x = rng() * width
    const y = rng() * height
    const color = ART_PALETTE[Math.floor(rng() * ART_PALETTE.length)]

    ctx.fillStyle = color
    ctx.globalAlpha = 0.5 + rng() * 0.5

    if (rng() > 0.6) {
      // Small circle accent
      const r = 5 + rng() * 15
      ctx.beginPath()
      ctx.arc(x, y, r, 0, Math.PI * 2)
      ctx.fill()
    } else {
      // Short line/stroke
      ctx.strokeStyle = color
      ctx.lineWidth = 1 + rng() * 3
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(x + (rng() - 0.5) * 100, y + (rng() - 0.5) * 80)
      ctx.stroke()
    }
  }

  // Layer 4: bold focal shapes
  ctx.globalAlpha = 1
  for (let i = 0; i < 3; i++) {
    const cx = width * 0.2 + rng() * width * 0.6
    const cy = height * 0.2 + rng() * height * 0.6
    const color = ART_PALETTE[Math.floor(rng() * ART_PALETTE.length)]

    ctx.fillStyle = color
    ctx.globalAlpha = 0.6 + rng() * 0.3

    // Large rectangle or circle — no ctx.save/restore (jsdom compat)
    if (rng() > 0.5) {
      const w = 40 + rng() * 100
      const h = 30 + rng() * 80
      ctx.fillRect(cx - w / 2, cy - h / 2, w, h)
    } else {
      const r = 20 + rng() * 50
      ctx.beginPath()
      ctx.arc(cx, cy, r, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  ctx.globalAlpha = 1
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}
