/**
 * @file Layout Engine — comic page layout templates and rendering.
 *
 * Provides predefined panel layout templates, layout suggestion by panel
 * count, and full-page rendering via the browser Canvas API (renderer
 * process). Each slot is specified in relative 0–1 coordinates so the
 * same template works at any resolution.
 */

import { loggerService } from '@logger'
import { drawBubbles } from './speechBubbleRenderer'
import type { SpeechBubble } from './speechBubbleRenderer'

const logger = loggerService.withContext('LayoutEngine')

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

export interface LayoutSlot {
  /** Panel index (0-based) */
  index: number
  /** Top-left x in relative coords (0–1) */
  x: number
  /** Top-left y in relative coords (0–1) */
  y: number
  /** Width in relative coords (0–1) */
  width: number
  /** Height in relative coords (0–1) */
  height: number
}

export interface LayoutTemplate {
  id: string
  name: string
  panelCount: number
  slots: LayoutSlot[]
  pageWidth: number
  pageHeight: number
  gutterWidth: number
}

export interface RenderedPage {
  dataUrl: string
  width: number
  height: number
  /** Uint8Array pixel data (RGBA) for downstream consumers */
  pixelData: Uint8ClampedArray
}

// ---------------------------------------------------------------------------
// Predefined layout templates
// ---------------------------------------------------------------------------

const TEMPLATES: LayoutTemplate[] = [
  // 1. 2×2 classic four-panel
  {
    id: '2x2',
    name: '2×2 经典四格',
    panelCount: 4,
    pageWidth: 2048,
    pageHeight: 2896,
    gutterWidth: 8,
    slots: [
      { index: 0, x: 0.02, y: 0.02, width: 0.47, height: 0.47 },
      { index: 1, x: 0.51, y: 0.02, width: 0.47, height: 0.47 },
      { index: 2, x: 0.02, y: 0.51, width: 0.47, height: 0.47 },
      { index: 3, x: 0.51, y: 0.51, width: 0.47, height: 0.47 }
    ]
  },
  // 2. 3-row horizontal strips
  {
    id: '3row',
    name: '3行横条',
    panelCount: 3,
    pageWidth: 2048,
    pageHeight: 2896,
    gutterWidth: 8,
    slots: [
      { index: 0, x: 0.02, y: 0.02, width: 0.96, height: 0.3 },
      { index: 1, x: 0.02, y: 0.35, width: 0.96, height: 0.3 },
      { index: 2, x: 0.02, y: 0.68, width: 0.96, height: 0.3 }
    ]
  },
  // 3. 4-panel irregular (large left, smaller right)
  {
    id: '4irregular',
    name: '4格不规则',
    panelCount: 4,
    pageWidth: 2048,
    pageHeight: 2896,
    gutterWidth: 8,
    slots: [
      { index: 0, x: 0.02, y: 0.02, width: 0.55, height: 0.55 },
      { index: 1, x: 0.59, y: 0.02, width: 0.39, height: 0.27 },
      { index: 2, x: 0.59, y: 0.31, width: 0.39, height: 0.26 },
      { index: 3, x: 0.02, y: 0.59, width: 0.96, height: 0.39 }
    ]
  },
  // 4. 5-panel mixed (3 small top, 2 large bottom)
  {
    id: '5mixed',
    name: '5格混合',
    panelCount: 5,
    pageWidth: 2048,
    pageHeight: 2896,
    gutterWidth: 8,
    slots: [
      { index: 0, x: 0.02, y: 0.02, width: 0.3, height: 0.3 },
      { index: 1, x: 0.35, y: 0.02, width: 0.3, height: 0.3 },
      { index: 2, x: 0.68, y: 0.02, width: 0.3, height: 0.3 },
      { index: 3, x: 0.02, y: 0.35, width: 0.47, height: 0.62 },
      { index: 4, x: 0.51, y: 0.35, width: 0.47, height: 0.62 }
    ]
  },
  // 5. 5-panel L-shape (right column spans full height)
  {
    id: '5lshape',
    name: '5格L型',
    panelCount: 5,
    pageWidth: 2048,
    pageHeight: 2896,
    gutterWidth: 8,
    slots: [
      { index: 0, x: 0.02, y: 0.02, width: 0.6, height: 0.31 },
      { index: 1, x: 0.02, y: 0.35, width: 0.6, height: 0.31 },
      { index: 2, x: 0.02, y: 0.68, width: 0.29, height: 0.3 },
      { index: 3, x: 0.33, y: 0.68, width: 0.29, height: 0.3 },
      { index: 4, x: 0.64, y: 0.02, width: 0.34, height: 0.96 }
    ]
  },
  // 6. 3×2 six-panel grid
  {
    id: '6grid',
    name: '3×2 六格',
    panelCount: 6,
    pageWidth: 2048,
    pageHeight: 2896,
    gutterWidth: 8,
    slots: [
      { index: 0, x: 0.02, y: 0.02, width: 0.31, height: 0.47 },
      { index: 1, x: 0.35, y: 0.02, width: 0.31, height: 0.47 },
      { index: 2, x: 0.68, y: 0.02, width: 0.31, height: 0.47 },
      { index: 3, x: 0.02, y: 0.51, width: 0.31, height: 0.47 },
      { index: 4, x: 0.35, y: 0.51, width: 0.31, height: 0.47 },
      { index: 5, x: 0.68, y: 0.51, width: 0.31, height: 0.47 }
    ]
  }
]

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/** Returns all available layout templates. */
export function getLayoutTemplates(): LayoutTemplate[] {
  return TEMPLATES
}

/** Suggests the best layout template for the given panel count. */
export function suggestLayout(panelCount: number): LayoutTemplate {
  // Exact match first
  const exact = TEMPLATES.find((t) => t.panelCount === panelCount)
  if (exact) return exact

  // Closest match by panel count (prefer >= so empty slots are filled with placeholders)
  const sorted = [...TEMPLATES].sort(
    (a, b) => Math.abs(a.panelCount - panelCount) - Math.abs(b.panelCount - panelCount)
  )
  logger.warn(`No exact layout for ${panelCount} panels, using closest: ${sorted[0].id}`)
  return sorted[0]
}

// ---------------------------------------------------------------------------
// Page rendering
// ---------------------------------------------------------------------------

/** Loads an image from a data URL or raw buffer (via helper canvas). */
function imageFromDataUrl(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = (e) => reject(e)
    img.src = dataUrl
  })
}

/**
 * Renders a comic page to a PNG data URL using the browser Canvas API.
 *
 * Each slot in the template is filled with the corresponding panel image
 * (cover-fit, center-cropped). Empty slots get a placeholder. Optional
 * speech bubbles are overlaid on top.
 */
export async function renderPage(options: {
  template: LayoutTemplate
  /** Panel images as data URLs; null = empty placeholder */
  panelImages: Array<{ dataUrl: string; width: number; height: number } | null>
  /** Optional speech bubbles keyed by slot index */
  speechBubbles?: Array<{ slotIndex: number; bubbles: SpeechBubble[] }>
}): Promise<RenderedPage> {
  try {
    const { template, panelImages, speechBubbles = [] } = options
    const { pageWidth: W, pageHeight: H, slots } = template

    logger.info(`Rendering page ${W}×${H} with ${slots.length} slots`)

    const canvas = document.createElement('canvas')
    canvas.width = W
    canvas.height = H
    const ctx = canvas.getContext('2d')!

    // White background
    ctx.fillStyle = '#FFFFFF'
    ctx.fillRect(0, 0, W, H)

    // Draw each slot
    for (const slot of slots) {
      const sx = slot.x * W
      const sy = slot.y * H
      const sw = slot.width * W
      const sh = slot.height * H

      const panel = panelImages[slot.index] ?? null

      if (panel) {
        // Draw image — cover-fit, center-crop
        const img = await imageFromDataUrl(panel.dataUrl)
        drawCoverFit(ctx, img, sx, sy, sw, sh)
      } else {
        // Placeholder: light grey + panel index
        ctx.fillStyle = '#E8E8E8'
        ctx.fillRect(sx, sy, sw, sh)
        ctx.fillStyle = '#999999'
        ctx.font = `bold ${Math.round(Math.min(sw, sh) * 0.15)}px sans-serif`
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(String(slot.index + 1), sx + sw / 2, sy + sh / 2)
      }

      // Border
      ctx.strokeStyle = '#000000'
      ctx.lineWidth = 2
      ctx.strokeRect(sx, sy, sw, sh)

      // Speech bubbles for this slot
      const bubbleSet = speechBubbles.find((b) => b.slotIndex === slot.index)
      if (bubbleSet?.bubbles.length) {
        drawBubbles(ctx, bubbleSet.bubbles, { x: sx, y: sy, width: sw, height: sh })
      }
    }

    const dataUrl = canvas.toDataURL('image/png')
    const imageData = ctx.getImageData(0, 0, W, H)

    return {
      dataUrl,
      width: W,
      height: H,
      pixelData: imageData.data
    }
  } catch (error) {
    logger.error('renderPage failed', error)
    throw error
  }
}

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

/**
 * Draws an image into a target rect using "cover" semantics — the image
 * fills the rect completely while maintaining aspect ratio, centering the
 * overflow crop.
 */
function drawCoverFit(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number
): void {
  const imgAspect = img.naturalWidth / img.naturalHeight
  const slotAspect = dw / dh

  let sx: number, sy: number, sw: number, sh: number

  if (imgAspect > slotAspect) {
    // Image is wider — crop sides
    sh = img.naturalHeight
    sw = sh * slotAspect
    sx = (img.naturalWidth - sw) / 2
    sy = 0
  } else {
    // Image is taller — crop top/bottom
    sw = img.naturalWidth
    sh = sw / slotAspect
    sx = 0
    sy = (img.naturalHeight - sh) / 2
  }

  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh)
}
