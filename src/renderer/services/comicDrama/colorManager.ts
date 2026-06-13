/**
 * @file Color Manager — global color consistency control for comic-drama.
 *
 * Provides dominant color extraction, 12 built-in color schemes, custom scheme
 * management, and project-level color consistency scoring.
 */

import * as z from 'zod'
import { loggerService } from '@logger'
import AiProvider, { type AiProviderConfig } from '@renderer/aiCore/AiProvider'
import type { Model, Provider } from '@renderer/types'

const logger = loggerService.withContext('ColorManager')

// Minimal config for internal LLM calls
const aiConfig: AiProviderConfig = {
  assistant: { id: '__color_manager__', name: 'ColorManager', prompt: '', type: 'comic', topics: [] },
  callType: 'comic-color',
  streamOutput: false
} as AiProviderConfig

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

export interface Color {
  r: number
  g: number
  b: number
  /** 0-1, how dominant this color is in the palette */
  weight?: number
}

export interface ColorScheme {
  id: string
  name: string
  primary: Color
  secondary: Color
  accent: Color
  background: Color
  text: Color
  highlight: Color
}

export interface ColorCorrection {
  /** Per-channel shift [-255, 255] */
  brightness: number
  contrast: number
  /** Hue rotation in degrees */
  hueShift: number
  saturation: number
  description: string
}

// ---------------------------------------------------------------------------
// HSL ↔ RGB conversion
// ---------------------------------------------------------------------------

export function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255
  const gn = g / 255
  const bn = b / 255
  const max = Math.max(rn, gn, bn)
  const min = Math.min(rn, gn, bn)
  const l = (max + min) / 2
  if (max === min) return [0, 0, l]

  const d = max - min
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
  let h = 0
  switch (max) {
    case rn:
      h = ((gn - bn) / d + (gn < bn ? 6 : 0)) / 6
      break
    case gn:
      h = ((bn - rn) / d + 2) / 6
      break
    case bn:
      h = ((rn - gn) / d + 4) / 6
      break
  }
  return [h, s, l]
}

function hue2rgb(p: number, q: number, t: number): number {
  let tn = t
  if (tn < 0) tn += 1
  if (tn > 1) tn -= 1
  if (tn < 1 / 6) return p + (q - p) * 6 * tn
  if (tn < 1 / 2) return q
  if (tn < 2 / 3) return p + (q - p) * (2 / 3 - tn) * 6
  return p
}

export function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  if (s === 0) {
    const v = Math.round(l * 255)
    return [v, v, v]
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s
  const p = 2 * l - q
  return [
    Math.round(hue2rgb(p, q, h + 1 / 3) * 255),
    Math.round(hue2rgb(p, q, h) * 255),
    Math.round(hue2rgb(p, q, h - 1 / 3) * 255)
  ]
}

// ---------------------------------------------------------------------------
// Color distance & helpers
// ---------------------------------------------------------------------------

function colorDistance(a: Color, b: Color): number {
  return Math.sqrt((a.r - b.r) ** 2 + (a.g - b.g) ** 2 + (a.b - b.b) ** 2)
}

function quantize(value: number, levels: number): number {
  const step = 256 / levels
  return Math.min(Math.floor(value / step) * step + Math.floor(step / 2), 255)
}

// ---------------------------------------------------------------------------
// Dominant color extraction (simplified k-means, top 8)
// ---------------------------------------------------------------------------

export function extractDominantColors(imageData: ImageData): Color[] {
  const { data } = imageData
  // Sample every 4th pixel for performance
  const samples: Color[] = []
  for (let i = 0; i < data.length; i += 16) {
    const r = data[i]
    const g = data[i + 1]
    const b = data[i + 2]
    const a = data[i + 3]
    if (a < 128) continue // skip transparent
    samples.push({
      r: quantize(r, 16),
      g: quantize(g, 16),
      b: quantize(b, 16)
    })
  }

  if (samples.length === 0) return []

  // Count occurrences per quantized bucket
  const bucketMap = new Map<string, { color: Color; count: number }>()
  for (const c of samples) {
    const key = `${c.r},${c.g},${c.b}`
    const existing = bucketMap.get(key)
    if (existing) {
      existing.count++
    } else {
      bucketMap.set(key, { color: { ...c }, count: 1 })
    }
  }

  // Top 8 buckets sorted by count
  const sorted = [...bucketMap.values()].sort((a, b) => b.count - a.count).slice(0, 8)

  const total = sorted.reduce((s, b) => s + b.count, 0)
  return sorted.map((b) => ({
    r: b.color.r,
    g: b.color.g,
    b: b.color.b,
    weight: b.count / total
  }))
}

// ---------------------------------------------------------------------------
// Extract colors from text description via LLM
// ---------------------------------------------------------------------------

export async function extractColorsFromDescription(
  scene: string,
  model?: Model,
  providerObj?: Provider
): Promise<ColorScheme> {
  const fallback = BUILTIN_SCHEMES[0]

  if (!model || !providerObj) {
    logger.info('No model/provider supplied, returning fallback scheme')
    return fallback
  }

  try {
    const ai = new AiProvider(model, providerObj)
    const prompt = `Analyze this scene description and return ONLY a JSON color scheme with keys: primary,secondary,accent,background,text,highlight. Each value is {r,g,b} (0-255). Scene: "${scene}"`

    const { getText } = await ai.completions(
      model.id,
      {
        messages: [
          { role: 'system', content: 'You are a color design assistant. Return only valid JSON, no markdown fences.' },
          { role: 'user', content: prompt }
        ]
      },
      aiConfig
    )

    const response = await getText()
    if (response.trim()) {
      const cleaned = response
        .trim()
        .replace(/^```json?\n?/, '')
        .replace(/\n?```$/, '')

      const RgbColorSchema = z.object({
        r: z.number(),
        g: z.number(),
        b: z.number()
      })

      const LlmColorSchemeSchema = z.object({
        primary: RgbColorSchema,
        secondary: RgbColorSchema,
        accent: RgbColorSchema,
        background: RgbColorSchema,
        text: RgbColorSchema,
        highlight: RgbColorSchema
      })

      const parsed = LlmColorSchemeSchema.parse(JSON.parse(cleaned))
      const makeColor = (obj: Record<string, number>): Color => ({
        r: Math.max(0, Math.min(255, Math.round(obj.r ?? 128))),
        g: Math.max(0, Math.min(255, Math.round(obj.g ?? 128))),
        b: Math.max(0, Math.min(255, Math.round(obj.b ?? 128)))
      })
      return {
        id: `llm-${Date.now()}`,
        name: `Auto: ${scene.slice(0, 20)}`,
        primary: makeColor(parsed.primary),
        secondary: makeColor(parsed.secondary),
        accent: makeColor(parsed.accent),
        background: makeColor(parsed.background),
        text: makeColor(parsed.text),
        highlight: makeColor(parsed.highlight)
      }
    }
  } catch (err) {
    logger.warn('LLM color extraction failed, using fallback', err as Error)
  }

  return fallback
}

// ---------------------------------------------------------------------------
// Built-in schemes
// ---------------------------------------------------------------------------

function cs(
  id: string,
  name: string,
  p: [number, number, number],
  s: [number, number, number],
  a: [number, number, number],
  bg: [number, number, number],
  t: [number, number, number],
  h: [number, number, number]
): ColorScheme {
  const c = (v: [number, number, number]): Color => ({ r: v[0], g: v[1], b: v[2] })
  return { id, name, primary: c(p), secondary: c(s), accent: c(a), background: c(bg), text: c(t), highlight: c(h) }
}

const BUILTIN_SCHEMES: ColorScheme[] = [
  cs(
    'warm-sunset',
    'Warm Sunset',
    [230, 100, 50],
    [245, 180, 80],
    [255, 220, 100],
    [45, 20, 15],
    [255, 240, 220],
    [255, 160, 60]
  ),
  cs(
    'cold-tech',
    'Cold Tech',
    [40, 120, 200],
    [80, 180, 240],
    [0, 220, 255],
    [15, 20, 30],
    [200, 220, 255],
    [100, 200, 255]
  ),
  cs(
    'japanese-fresh',
    'Japanese Fresh',
    [255, 130, 160],
    [180, 230, 200],
    [255, 220, 100],
    [255, 252, 245],
    [80, 60, 70],
    [255, 180, 200]
  ),
  cs(
    'dark-gothic',
    'Dark Gothic',
    [100, 20, 40],
    [60, 40, 80],
    [180, 50, 80],
    [15, 10, 20],
    [200, 180, 190],
    [220, 60, 90]
  ),
  cs(
    'cyberpunk',
    'Cyberpunk',
    [200, 0, 255],
    [0, 255, 180],
    [255, 0, 100],
    [10, 5, 20],
    [230, 220, 255],
    [255, 50, 200]
  ),
  cs(
    'vintage',
    'Vintage Retro',
    [180, 140, 90],
    [140, 100, 60],
    [220, 180, 60],
    [60, 45, 30],
    [240, 225, 200],
    [200, 160, 80]
  ),
  cs(
    'spring',
    'Spring',
    [120, 200, 100],
    [200, 255, 160],
    [255, 200, 100],
    [245, 255, 240],
    [60, 80, 40],
    [180, 230, 120]
  ),
  cs('summer', 'Summer', [50, 180, 230], [255, 220, 50], [255, 120, 50], [135, 210, 255], [30, 60, 80], [255, 180, 0]),
  cs('autumn', 'Autumn', [200, 100, 30], [160, 60, 20], [220, 180, 50], [50, 30, 15], [240, 220, 180], [230, 140, 40]),
  cs(
    'winter',
    'Winter',
    [160, 200, 230],
    [100, 150, 200],
    [200, 230, 255],
    [230, 240, 250],
    [40, 60, 80],
    [180, 210, 240]
  ),
  cs(
    'dreamy',
    'Dreamy',
    [180, 140, 220],
    [220, 180, 240],
    [255, 200, 230],
    [250, 240, 255],
    [80, 60, 100],
    [200, 160, 255]
  ),
  cs('horror', 'Horror', [140, 10, 10], [80, 80, 80], [200, 180, 0], [20, 15, 10], [200, 190, 170], [255, 30, 30])
]

export function getBuiltinSchemes(): ColorScheme[] {
  return [...BUILTIN_SCHEMES]
}

// ---------------------------------------------------------------------------
// Custom schemes (persisted in localStorage)
// ---------------------------------------------------------------------------

const CUSTOM_KEY = 'comicDrama:customColorSchemes'

export function saveCustomScheme(scheme: ColorScheme): void {
  try {
    const existing = loadCustomSchemes()
    existing.push(scheme)
    localStorage.setItem(CUSTOM_KEY, JSON.stringify(existing))
    logger.info('Saved custom color scheme', { id: scheme.id })
  } catch (err) {
    logger.error('Failed to save custom scheme', err as Error)
  }
}

function loadCustomSchemes(): ColorScheme[] {
  try {
    const raw = localStorage.getItem(CUSTOM_KEY)
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

// ---------------------------------------------------------------------------
// Consistency scoring
// ---------------------------------------------------------------------------

export function compareColorSimilarity(colors1: Color[], colors2: Color[]): number {
  if (colors1.length === 0 || colors2.length === 0) return 0

  const maxDist = Math.sqrt(255 ** 2 * 3) // ~441.67
  let totalSim = 0
  let comparisons = 0

  for (const c1 of colors1) {
    let bestDist = Infinity
    for (const c2 of colors2) {
      const d = colorDistance(c1, c2)
      if (d < bestDist) bestDist = d
    }
    totalSim += 1 - bestDist / maxDist
    comparisons++
  }

  return comparisons > 0 ? (totalSim / comparisons) * 100 : 0
}

export function scoreProjectColorConsistency(panels: { colors: Color[] }[]): number {
  if (panels.length < 2) return 100

  let totalSim = 0
  let pairs = 0
  for (let i = 0; i < panels.length - 1; i++) {
    if (panels[i].colors.length === 0 || panels[i + 1].colors.length === 0) continue
    totalSim += compareColorSimilarity(panels[i].colors, panels[i + 1].colors)
    pairs++
  }

  return pairs > 0 ? Math.round(totalSim / pairs) : 0
}

export function suggestColorCorrection(current: Color[], target: ColorScheme): ColorCorrection {
  if (current.length === 0) {
    return { brightness: 0, contrast: 0, hueShift: 0, saturation: 0, description: 'No colors to analyze' }
  }

  // Average current color
  const avgR = current.reduce((s, c) => s + c.r, 0) / current.length
  const avgG = current.reduce((s, c) => s + c.g, 0) / current.length
  const avgB = current.reduce((s, c) => s + c.b, 0) / current.length

  // Target primary as reference
  const tR = target.primary.r
  const tG = target.primary.g
  const tB = target.primary.b

  const [cH, cS] = rgbToHsl(avgR, avgG, avgB)
  const [tH, tS] = rgbToHsl(tR, tG, tB)

  const brightness = Math.round((tR + tG + tB) / 3 - (avgR + avgG + avgB) / 3)
  const contrast = 0
  const hueShift = Math.round((tH - cH) * 360)
  const saturation = Math.round((tS - cS) * 100)

  return {
    brightness: Math.max(-50, Math.min(50, brightness)),
    contrast,
    hueShift,
    saturation: Math.max(-50, Math.min(50, saturation)),
    description: `Shift hue ${hueShift}°, saturation ${saturation > 0 ? '+' : ''}${saturation}%, brightness ${brightness > 0 ? '+' : ''}${brightness}`
  }
}
