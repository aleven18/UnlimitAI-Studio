/**
 * Procedural texture generators — all created via canvas, no external assets.
 */
import * as THREE from 'three'

import { mulberry32 } from './DeterministicRandom'

/** Procedural wood texture with grain lines and knots */
export function createWoodTexture(width = 512, height = 512): THREE.CanvasTexture {
  const rand = mulberry32(123)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')!

  // Base warm wood color
  ctx.fillStyle = '#a0805a'
  ctx.fillRect(0, 0, width, height)

  // Wood grain lines
  for (let i = 0; i < 60; i++) {
    const y = rand() * height
    const alpha = 0.05 + rand() * 0.12
    ctx.strokeStyle = `rgba(60, 40, 20, ${alpha})`
    ctx.lineWidth = 1 + rand() * 3
    ctx.beginPath()
    ctx.moveTo(0, y)
    for (let x = 0; x < width; x += 20) {
      ctx.lineTo(x, y + Math.sin(x * 0.02) * 3 + (rand() - 0.5) * 2)
    }
    ctx.stroke()
  }

  // Knots
  for (let i = 0; i < 3; i++) {
    const kx = rand() * width
    const ky = rand() * height
    const grad = ctx.createRadialGradient(kx, ky, 0, kx, ky, 12)
    grad.addColorStop(0, 'rgba(60, 35, 15, 0.4)')
    grad.addColorStop(1, 'rgba(60, 35, 15, 0)')
    ctx.fillStyle = grad
    ctx.fillRect(kx - 15, ky - 15, 30, 30)
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(2, 2)
  return tex
}

/** Procedural wood floor texture with plank divisions */
export function createWoodFloorTexture(width = 512, height = 512): THREE.CanvasTexture {
  const rand = mulberry32(456)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')!

  // Lighter floor base
  ctx.fillStyle = '#c9a87c'
  ctx.fillRect(0, 0, width, height)

  // Plank divisions
  const plankH = height / 6
  for (let row = 0; row < 6; row++) {
    const yOff = row * plankH
    // Plank separator
    ctx.strokeStyle = 'rgba(80, 55, 30, 0.3)'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(0, yOff)
    ctx.lineTo(width, yOff)
    ctx.stroke()

    // Grain per plank
    for (let g = 0; g < 15; g++) {
      const gy = yOff + rand() * plankH
      ctx.strokeStyle = `rgba(90, 60, 30, ${0.04 + rand() * 0.06})`
      ctx.lineWidth = 0.5 + rand() * 2
      ctx.beginPath()
      ctx.moveTo(0, gy)
      ctx.lineTo(width, gy + (rand() - 0.5) * 4)
      ctx.stroke()
    }
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(3, 3)
  return tex
}

/** Procedural wall normal map with subtle plaster bumps */
export function createWallNormalMap(width = 256, height = 256): THREE.CanvasTexture {
  const rand = mulberry32(789)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')!

  // Neutral normal (128, 128, 255)
  ctx.fillStyle = '#8080ff'
  ctx.fillRect(0, 0, width, height)

  // Subtle bumps for plaster texture
  for (let i = 0; i < 400; i++) {
    const x = rand() * width
    const y = rand() * height
    const r = 1 + rand() * 3
    const dx = (rand() - 0.5) * 30
    const dy = (rand() - 0.5) * 30
    ctx.fillStyle = `rgb(${128 + dx}, ${128 + dy}, 255)`
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  return tex
}
