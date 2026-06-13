/**
 * @file Dynamic Effects — comic visual effect library for panels & video.
 *
 * Provides speed lines, impact effects, emotion markers, atmosphere
 * particles, sound-effect text, and comic-specific transitions — all
 * rendered on Canvas 2D.
 */

import { loggerService } from '@logger'

const logger = loggerService.withContext('DynamicEffects')

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

export interface ComicEffect {
  type: 'speed' | 'impact' | 'emotion' | 'atmosphere' | 'sound' | 'transition'
  intensity: number // 0-1
  position: { x: number; y: number }
  angle: number
  scale: number
  color: string
  opacity: number
  animated: boolean
  params: Record<string, unknown>
}

export interface EffectCategory {
  id: string
  name: string
  types: string[]
}

export interface EffectPreset {
  id: string
  name: string
  category: string
  effects: ComicEffect[]
}

// Per-type param interfaces

export interface SpeedLineParams {
  type: 'straight' | 'curve' | 'radial' | 'concentrated'
  density: number
  length: number
  angle: number
  intensity: number
  color: string
  opacity: number
  position: { x: number; y: number }
  bounds: Rect
}

export interface ImpactParams {
  type: 'explosion' | 'shockwave' | 'shake' | 'debris'
  intensity: number
  position: { x: number; y: number }
  scale: number
  color: string
  opacity: number
  bounds: Rect
}

export interface EmotionParams {
  type: 'sweat' | 'anger' | 'exclaim' | 'question' | 'note' | 'heart' | 'star' | 'flower'
  intensity: number
  position: { x: number; y: number }
  scale: number
  color: string
  opacity: number
}

export interface AtmosphereParams {
  type: 'rain' | 'snow' | 'sakura' | 'leaves' | 'smoke' | 'fire' | 'glow' | 'particles'
  density: number
  intensity: number
  color: string
  opacity: number
  bounds: Rect
  direction?: { x: number; y: number }
}

export interface SoundEffectParams {
  text: string
  position: { x: number; y: number }
  fontSize: number
  color: string
  strokeColor: string
  opacity: number
  angle: number
  scale: number
  style: 'bold' | 'outline' | 'shadow' | 'comic' | 'horror'
}

// ---------------------------------------------------------------------------
// Effect categories
// ---------------------------------------------------------------------------

export function getEffectCategories(): EffectCategory[] {
  return [
    { id: 'speed', name: 'Speed Lines', types: ['straight', 'curve', 'radial', 'concentrated'] },
    { id: 'impact', name: 'Impact Effects', types: ['explosion', 'shockwave', 'shake', 'debris'] },
    {
      id: 'emotion',
      name: 'Emotion Effects',
      types: ['sweat', 'anger', 'exclaim', 'question', 'note', 'heart', 'star', 'flower']
    },
    {
      id: 'atmosphere',
      name: 'Atmosphere',
      types: ['rain', 'snow', 'sakura', 'leaves', 'smoke', 'fire', 'glow', 'particles']
    },
    { id: 'sound', name: 'Sound Effects', types: ['bold', 'outline', 'shadow', 'comic', 'horror'] },
    { id: 'transition', name: 'Transitions', types: ['page-turn', 'paper-tear', 'ink-spread', 'halftone'] }
  ]
}

// ---------------------------------------------------------------------------
// Preset library (30 presets)
// ---------------------------------------------------------------------------

export function getEffectPresets(): EffectPreset[] {
  return [
    // Speed line presets (6)
    makePreset('sl-straight', 'Straight Lines', 'speed', 'speed', {
      type: 'straight',
      density: 30,
      length: 80,
      angle: 0
    }),
    makePreset('sl-diagonal', 'Diagonal Lines', 'speed', 'speed', {
      type: 'straight',
      density: 25,
      length: 90,
      angle: 45
    }),
    makePreset('sl-radial', 'Radial Burst', 'speed', 'speed', { type: 'radial', density: 40, length: 70, angle: 0 }),
    makePreset('sl-curve', 'Curved Speed', 'speed', 'speed', { type: 'curve', density: 20, length: 60, angle: 30 }),
    makePreset('sl-concentrated', 'Focus Lines', 'speed', 'speed', {
      type: 'concentrated',
      density: 50,
      length: 50,
      angle: 0
    }),
    makePreset('sl-intense', 'Intense Rush', 'speed', 'speed', {
      type: 'straight',
      density: 60,
      length: 120,
      angle: 15
    }),
    // Impact presets (6)
    makePreset('im-explosion', 'Explosion', 'impact', 'impact', { type: 'explosion', intensity: 0.9, scale: 1.5 }),
    makePreset('im-shockwave', 'Shockwave', 'impact', 'impact', { type: 'shockwave', intensity: 0.7, scale: 1.2 }),
    makePreset('im-shake', 'Screen Shake', 'impact', 'impact', { type: 'shake', intensity: 0.6, scale: 1 }),
    makePreset('im-debris', 'Debris Splash', 'impact', 'impact', { type: 'debris', intensity: 0.8, scale: 1.3 }),
    makePreset('im-bigboom', 'Big Boom', 'impact', 'impact', { type: 'explosion', intensity: 1, scale: 2 }),
    makePreset('im-punch', 'Punch Impact', 'impact', 'impact', { type: 'shockwave', intensity: 0.5, scale: 0.8 }),
    // Emotion presets (6)
    makePreset('em-sweat', 'Sweat Drop', 'emotion', 'emotion', { type: 'sweat', intensity: 0.6, scale: 1 }),
    makePreset('em-anger', 'Anger Symbol', 'emotion', 'emotion', { type: 'anger', intensity: 0.8, scale: 1.2 }),
    makePreset('em-exclaim', 'Exclamation!', 'emotion', 'emotion', { type: 'exclaim', intensity: 0.7, scale: 1 }),
    makePreset('em-question', 'Question?', 'emotion', 'emotion', { type: 'question', intensity: 0.5, scale: 1 }),
    makePreset('em-heart', 'Heart', 'emotion', 'emotion', { type: 'heart', intensity: 0.8, scale: 1.5 }),
    makePreset('em-star', 'Star Sparkle', 'emotion', 'emotion', { type: 'star', intensity: 0.7, scale: 1 }),
    // Atmosphere presets (6)
    makePreset('at-rain', 'Rain', 'atmosphere', 'atmosphere', { type: 'rain', density: 100, intensity: 0.6 }),
    makePreset('at-snow', 'Snowfall', 'atmosphere', 'atmosphere', { type: 'snow', density: 50, intensity: 0.5 }),
    makePreset('at-sakura', 'Cherry Blossoms', 'atmosphere', 'atmosphere', {
      type: 'sakura',
      density: 30,
      intensity: 0.4
    }),
    makePreset('at-smoke', 'Smoke', 'atmosphere', 'atmosphere', { type: 'smoke', density: 20, intensity: 0.5 }),
    makePreset('at-fire', 'Fire', 'atmosphere', 'atmosphere', { type: 'fire', density: 40, intensity: 0.8 }),
    makePreset('at-glow', 'Glow Aura', 'atmosphere', 'atmosphere', { type: 'glow', density: 15, intensity: 0.3 }),
    // Sound-effect presets (6)
    makePreset('sf-boom', 'BOOM!', 'sound', 'sound', { text: 'BOOM!', style: 'bold', fontSize: 72 }),
    makePreset('sf-crash', 'CRASH!', 'sound', 'sound', { text: 'CRASH!', style: 'comic', fontSize: 64 }),
    makePreset('sf-bang', 'BANG!', 'sound', 'sound', { text: 'BANG!', style: 'outline', fontSize: 80 }),
    makePreset('sf-wham', 'WHAM!', 'sound', 'sound', { text: 'WHAM!', style: 'shadow', fontSize: 68 }),
    makePreset('sf-pow', 'POW!', 'sound', 'sound', { text: 'POW!', style: 'comic', fontSize: 76 }),
    makePreset('sf-zap', 'ZAP!', 'sound', 'sound', { text: 'ZAP!', style: 'bold', fontSize: 56 })
  ]
}

function makePreset(
  id: string,
  name: string,
  category: string,
  type: ComicEffect['type'],
  extra: Record<string, unknown>
): EffectPreset {
  return {
    id,
    name,
    category,
    effects: [
      {
        type,
        intensity: (extra.intensity as number) ?? 0.7,
        position: { x: 0.5, y: 0.5 },
        angle: (extra.angle as number) ?? 0,
        scale: (extra.scale as number) ?? 1,
        color: '#000000',
        opacity: 1,
        animated: false,
        params: extra
      }
    ]
  }
}

// ---------------------------------------------------------------------------
// Speed line rendering
// ---------------------------------------------------------------------------

export function renderSpeedLines(ctx: CanvasRenderingContext2D, params: SpeedLineParams): void {
  const { density, length, angle, color, opacity, bounds } = params
  ctx.save()
  ctx.globalAlpha = opacity
  ctx.strokeStyle = color
  ctx.lineWidth = 1.5

  const cx = bounds.x + bounds.w / 2
  const cy = bounds.y + bounds.h / 2

  if (params.type === 'radial') {
    for (let i = 0; i < density; i++) {
      const a = (i / density) * Math.PI * 2
      const innerR = Math.min(bounds.w, bounds.h) * 0.2
      const outerR = innerR + length * params.intensity
      ctx.beginPath()
      ctx.moveTo(cx + Math.cos(a) * innerR, cy + Math.sin(a) * innerR)
      ctx.lineTo(cx + Math.cos(a) * outerR, cy + Math.sin(a) * outerR)
      ctx.stroke()
    }
  } else {
    // Straight / curve / concentrated
    const count = Math.round(density * params.intensity)
    for (let i = 0; i < count; i++) {
      const offsetY = (i / count - 0.5) * bounds.h
      const startX = bounds.x
      const endX = bounds.x + length * params.intensity
      ctx.beginPath()
      ctx.moveTo(startX, cy + offsetY)
      if (params.type === 'curve') {
        const cpx = (startX + endX) / 2
        const cpy = cy + offsetY + Math.sin(i * 0.5) * 20
        ctx.quadraticCurveTo(cpx, cpy, endX, cy + offsetY + 5)
      } else {
        ctx.lineTo(endX, cy + offsetY)
      }
      ctx.stroke()
    }
  }

  ctx.restore()
}

// ---------------------------------------------------------------------------
// Impact rendering
// ---------------------------------------------------------------------------

export function renderImpactEffect(ctx: CanvasRenderingContext2D, params: ImpactParams): void {
  const { position, scale, color, opacity } = params
  ctx.save()
  ctx.globalAlpha = opacity

  if (params.type === 'explosion') {
    const rays = 16
    const baseR = 30 * scale * params.intensity
    ctx.fillStyle = color
    for (let i = 0; i < rays; i++) {
      const a = (i / rays) * Math.PI * 2
      const r = baseR + Math.random() * baseR * 0.5
      ctx.beginPath()
      ctx.moveTo(position.x, position.y)
      ctx.lineTo(position.x + Math.cos(a - 0.15) * r * 0.3, position.y + Math.sin(a - 0.15) * r * 0.3)
      ctx.lineTo(position.x + Math.cos(a) * r, position.y + Math.sin(a) * r)
      ctx.lineTo(position.x + Math.cos(a + 0.15) * r * 0.3, position.y + Math.sin(a + 0.15) * r * 0.3)
      ctx.closePath()
      ctx.fill()
    }
  } else if (params.type === 'shockwave') {
    const rings = 3
    for (let i = 0; i < rings; i++) {
      const r = (20 + i * 15) * scale * params.intensity
      ctx.strokeStyle = color
      ctx.lineWidth = 3 - i
      ctx.beginPath()
      ctx.arc(position.x, position.y, r, 0, Math.PI * 2)
      ctx.stroke()
    }
  } else if (params.type === 'shake') {
    // Draw short zigzag lines around the position
    ctx.strokeStyle = color
    ctx.lineWidth = 2
    const segments = 8
    const shakeR = 20 * scale * params.intensity
    ctx.beginPath()
    for (let i = 0; i <= segments; i++) {
      const a = (i / segments) * Math.PI * 2
      const offset = i % 2 === 0 ? 0 : shakeR
      const px = position.x + Math.cos(a) * (10 + offset)
      const py = position.y + Math.sin(a) * (10 + offset)
      if (i === 0) ctx.moveTo(px, py)
      else ctx.lineTo(px, py)
    }
    ctx.closePath()
    ctx.stroke()
  } else if (params.type === 'debris') {
    const pieces = 12
    ctx.fillStyle = color
    for (let i = 0; i < pieces; i++) {
      const a = (i / pieces) * Math.PI * 2 + Math.random() * 0.3
      const dist = (15 + Math.random() * 25) * scale * params.intensity
      const size = 2 + Math.random() * 4
      ctx.save()
      ctx.translate(position.x + Math.cos(a) * dist, position.y + Math.sin(a) * dist)
      ctx.rotate(a)
      ctx.fillRect(-size / 2, -size / 2, size, size)
      ctx.restore()
    }
  }

  ctx.restore()
}

// ---------------------------------------------------------------------------
// Emotion rendering
// ---------------------------------------------------------------------------

export function renderEmotionEffect(ctx: CanvasRenderingContext2D, params: EmotionParams): void {
  const { position, scale, color, opacity } = params
  ctx.save()
  ctx.globalAlpha = opacity
  const s = scale * 20

  switch (params.type) {
    case 'sweat': {
      ctx.fillStyle = '#88ccff'
      ctx.beginPath()
      ctx.moveTo(position.x, position.y - s)
      ctx.quadraticCurveTo(position.x + s * 0.5, position.y, position.x, position.y + s * 0.7)
      ctx.quadraticCurveTo(position.x - s * 0.5, position.y, position.x, position.y - s)
      ctx.fill()
      break
    }
    case 'anger': {
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.moveTo(position.x, position.y - s)
      ctx.lineTo(position.x + s * 0.3, position.y - s * 0.3)
      ctx.lineTo(position.x + s, position.y - s * 0.2)
      ctx.lineTo(position.x + s * 0.4, position.y + s * 0.2)
      ctx.lineTo(position.x + s * 0.5, position.y + s)
      ctx.lineTo(position.x, position.y + s * 0.4)
      ctx.lineTo(position.x - s * 0.5, position.y + s)
      ctx.lineTo(position.x - s * 0.4, position.y + s * 0.2)
      ctx.lineTo(position.x - s, position.y - s * 0.2)
      ctx.lineTo(position.x - s * 0.3, position.y - s * 0.3)
      ctx.closePath()
      ctx.fill()
      break
    }
    case 'exclaim': {
      ctx.fillStyle = color
      ctx.font = `bold ${s * 2}px sans-serif`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText('!', position.x, position.y)
      break
    }
    case 'question': {
      ctx.fillStyle = color
      ctx.font = `bold ${s * 2}px sans-serif`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText('?', position.x, position.y)
      break
    }
    case 'note': {
      ctx.fillStyle = color
      ctx.font = `${s * 1.5}px serif`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText('♪', position.x, position.y)
      break
    }
    case 'heart': {
      ctx.fillStyle = '#ff3366'
      ctx.beginPath()
      const hs = s * 0.5
      ctx.moveTo(position.x, position.y + hs)
      ctx.bezierCurveTo(
        position.x - hs,
        position.y,
        position.x - hs,
        position.y - hs,
        position.x,
        position.y - hs * 0.4
      )
      ctx.bezierCurveTo(position.x + hs, position.y - hs, position.x + hs, position.y, position.x, position.y + hs)
      ctx.fill()
      break
    }
    case 'star': {
      ctx.fillStyle = '#ffdd00'
      const spikes = 5
      const outerR = s
      const innerR = s * 0.4
      ctx.beginPath()
      for (let i = 0; i < spikes * 2; i++) {
        const r = i % 2 === 0 ? outerR : innerR
        const a = (i / (spikes * 2)) * Math.PI * 2 - Math.PI / 2
        const px = position.x + Math.cos(a) * r
        const py = position.y + Math.sin(a) * r
        if (i === 0) ctx.moveTo(px, py)
        else ctx.lineTo(px, py)
      }
      ctx.closePath()
      ctx.fill()
      break
    }
    case 'flower': {
      ctx.fillStyle = '#ffaacc'
      const petals = 5
      for (let i = 0; i < petals; i++) {
        const a = (i / petals) * Math.PI * 2
        ctx.beginPath()
        ctx.ellipse(
          position.x + Math.cos(a) * s * 0.4,
          position.y + Math.sin(a) * s * 0.4,
          s * 0.35,
          s * 0.2,
          a,
          0,
          Math.PI * 2
        )
        ctx.fill()
      }
      ctx.fillStyle = '#ffee55'
      ctx.beginPath()
      ctx.arc(position.x, position.y, s * 0.2, 0, Math.PI * 2)
      ctx.fill()
      break
    }
  }

  ctx.restore()
}

// ---------------------------------------------------------------------------
// Atmosphere rendering
// ---------------------------------------------------------------------------

export function renderAtmosphereEffect(ctx: CanvasRenderingContext2D, params: AtmosphereParams): void {
  const { density, intensity, color, opacity, bounds } = params
  ctx.save()
  ctx.globalAlpha = opacity * intensity

  const count = Math.round(density * intensity)

  switch (params.type) {
    case 'rain': {
      ctx.strokeStyle = color
      ctx.lineWidth = 1
      for (let i = 0; i < count; i++) {
        const x = bounds.x + Math.random() * bounds.w
        const y = bounds.y + Math.random() * bounds.h
        const len = 10 + Math.random() * 15
        ctx.beginPath()
        ctx.moveTo(x, y)
        ctx.lineTo(x - 2, y + len)
        ctx.stroke()
      }
      break
    }
    case 'snow': {
      ctx.fillStyle = '#ffffff'
      for (let i = 0; i < count; i++) {
        const x = bounds.x + Math.random() * bounds.w
        const y = bounds.y + Math.random() * bounds.h
        const r = 1 + Math.random() * 3
        ctx.beginPath()
        ctx.arc(x, y, r, 0, Math.PI * 2)
        ctx.fill()
      }
      break
    }
    case 'sakura':
    case 'leaves': {
      ctx.fillStyle = params.type === 'sakura' ? '#ffb7c5' : '#8b6914'
      for (let i = 0; i < count; i++) {
        const x = bounds.x + Math.random() * bounds.w
        const y = bounds.y + Math.random() * bounds.h
        const sz = 3 + Math.random() * 5
        ctx.save()
        ctx.translate(x, y)
        ctx.rotate(Math.random() * Math.PI * 2)
        ctx.beginPath()
        ctx.ellipse(0, 0, sz, sz * 0.5, 0, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
      }
      break
    }
    case 'smoke': {
      for (let i = 0; i < count; i++) {
        const x = bounds.x + Math.random() * bounds.w
        const y = bounds.y + Math.random() * bounds.h
        const r = 10 + Math.random() * 30
        const grad = ctx.createRadialGradient(x, y, 0, x, y, r)
        grad.addColorStop(0, `rgba(200,200,200,${0.3 * intensity})`)
        grad.addColorStop(1, 'rgba(200,200,200,0)')
        ctx.fillStyle = grad
        ctx.beginPath()
        ctx.arc(x, y, r, 0, Math.PI * 2)
        ctx.fill()
      }
      break
    }
    case 'fire': {
      for (let i = 0; i < count; i++) {
        const x = bounds.x + bounds.w * 0.3 + Math.random() * bounds.w * 0.4
        const y = bounds.y + bounds.h * 0.5 + Math.random() * bounds.h * 0.5
        const r = 5 + Math.random() * 15
        const grad = ctx.createRadialGradient(x, y, 0, x, y, r)
        grad.addColorStop(0, `rgba(255,200,50,${0.8 * intensity})`)
        grad.addColorStop(0.5, `rgba(255,100,20,${0.4 * intensity})`)
        grad.addColorStop(1, 'rgba(255,50,0,0)')
        ctx.fillStyle = grad
        ctx.beginPath()
        ctx.arc(x, y, r, 0, Math.PI * 2)
        ctx.fill()
      }
      break
    }
    case 'glow': {
      const cx = bounds.x + bounds.w / 2
      const cy = bounds.y + bounds.h / 2
      const r = Math.max(bounds.w, bounds.h) * 0.4
      const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r)
      grad.addColorStop(0, `rgba(255,255,200,${0.5 * intensity})`)
      grad.addColorStop(1, 'rgba(255,255,200,0)')
      ctx.fillStyle = grad
      ctx.beginPath()
      ctx.arc(cx, cy, r, 0, Math.PI * 2)
      ctx.fill()
      break
    }
    case 'particles': {
      ctx.fillStyle = color
      for (let i = 0; i < count; i++) {
        const x = bounds.x + Math.random() * bounds.w
        const y = bounds.y + Math.random() * bounds.h
        const sz = 1 + Math.random() * 3
        ctx.beginPath()
        ctx.arc(x, y, sz, 0, Math.PI * 2)
        ctx.fill()
      }
      break
    }
  }

  ctx.restore()
}

// ---------------------------------------------------------------------------
// Sound-effect text rendering
// ---------------------------------------------------------------------------

export function renderSoundEffect(ctx: CanvasRenderingContext2D, params: SoundEffectParams): void {
  ctx.save()
  ctx.globalAlpha = params.opacity
  ctx.translate(params.position.x, params.position.y)
  ctx.rotate((params.angle * Math.PI) / 180)
  ctx.scale(params.scale, params.scale)

  const font = `${params.fontSize}px impact, sans-serif`
  ctx.font = font
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  switch (params.style) {
    case 'bold':
      ctx.fillStyle = params.color
      ctx.fillText(params.text, 0, 0)
      break
    case 'outline':
      ctx.strokeStyle = params.strokeColor
      ctx.lineWidth = 4
      ctx.strokeText(params.text, 0, 0)
      ctx.fillStyle = params.color
      ctx.fillText(params.text, 0, 0)
      break
    case 'shadow':
      ctx.fillStyle = 'rgba(0,0,0,0.5)'
      ctx.fillText(params.text, 3, 3)
      ctx.fillStyle = params.color
      ctx.fillText(params.text, 0, 0)
      break
    case 'comic':
      ctx.strokeStyle = params.strokeColor
      ctx.lineWidth = 5
      ctx.lineJoin = 'round'
      ctx.strokeText(params.text, 0, 0)
      ctx.fillStyle = params.color
      ctx.fillText(params.text, 0, 0)
      break
    case 'horror':
      ctx.fillStyle = params.color
      ctx.fillText(params.text, 0, 0)
      ctx.strokeStyle = '#ff0000'
      ctx.lineWidth = 2
      ctx.strokeText(params.text, Math.random() * 2, Math.random() * 2)
      break
  }

  ctx.restore()
}

// ---------------------------------------------------------------------------
// Generic render + compose
// ---------------------------------------------------------------------------

export function renderEffect(ctx: CanvasRenderingContext2D, effect: ComicEffect, bounds: Rect): void {
  try {
    const pos = {
      x: bounds.x + effect.position.x * bounds.w,
      y: bounds.y + effect.position.y * bounds.h
    }

    switch (effect.type) {
      case 'speed':
        renderSpeedLines(ctx, {
          type: (effect.params.type as SpeedLineParams['type']) ?? 'straight',
          density: (effect.params.density as number) ?? 30,
          length: (effect.params.length as number) ?? 80,
          angle: effect.angle,
          intensity: effect.intensity,
          color: effect.color,
          opacity: effect.opacity,
          position: pos,
          bounds
        })
        break
      case 'impact':
        renderImpactEffect(ctx, {
          type: (effect.params.type as ImpactParams['type']) ?? 'explosion',
          intensity: effect.intensity,
          position: pos,
          scale: effect.scale,
          color: effect.color,
          opacity: effect.opacity,
          bounds
        })
        break
      case 'emotion':
        renderEmotionEffect(ctx, {
          type: (effect.params.type as EmotionParams['type']) ?? 'star',
          intensity: effect.intensity,
          position: pos,
          scale: effect.scale,
          color: effect.color,
          opacity: effect.opacity
        })
        break
      case 'atmosphere':
        renderAtmosphereEffect(ctx, {
          type: (effect.params.type as AtmosphereParams['type']) ?? 'particles',
          density: (effect.params.density as number) ?? 50,
          intensity: effect.intensity,
          color: effect.color,
          opacity: effect.opacity,
          bounds
        })
        break
      case 'sound':
        renderSoundEffect(ctx, {
          text: (effect.params.text as string) ?? 'BOOM!',
          position: pos,
          fontSize: (effect.params.fontSize as number) ?? 64,
          color: effect.color,
          strokeColor: (effect.params.strokeColor as string) ?? '#000',
          opacity: effect.opacity,
          angle: effect.angle,
          scale: effect.scale,
          style: (effect.params.style as SoundEffectParams['style']) ?? 'bold'
        })
        break
      default:
        logger.warn('Unknown effect type', { type: effect.type })
    }
  } catch (error) {
    logger.error('renderEffect failed', error)
  }
}

export function composeEffects(ctx: CanvasRenderingContext2D, effects: ComicEffect[], bounds: Rect): void {
  try {
    // Render in order (lower index = behind)
    for (const effect of effects) {
      renderEffect(ctx, effect, bounds)
    }
  } catch (error) {
    logger.error('composeEffects failed', error)
  }
}
