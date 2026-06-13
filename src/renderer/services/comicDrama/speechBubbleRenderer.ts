/**
 * @file Speech Bubble Renderer — draws dialogue bubbles onto a Canvas 2D context.
 *
 * Supports speech (rounded rect + tail), thought (ellipse + dots),
 * narration (semi-transparent yellow box), and shout (starburst) bubble
 * types. Text is auto-wrapped and vertically centred within the bubble.
 */

import { loggerService } from '@logger'

// logger available for future debug needs
const _logger = loggerService.withContext('SpeechBubbleRenderer')

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

export interface SpeechBubble {
  text: string
  /** Centre x within slot (0–1). If omitted, auto-positioned. */
  x?: number
  /** Centre y within slot (0–1). If omitted, auto-positioned. */
  y?: number
  type: 'speech' | 'thought' | 'narration' | 'shout'
  tailDirection?: 'left' | 'right' | 'top' | 'bottom'
  fontSize?: number
  /** Max bubble width in px (default 200) */
  maxWidth?: number
}

export interface RenderedBubble {
  x: number
  y: number
  width: number
  height: number
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const CJK_FONT = '"PingFang SC", "Microsoft YaHei", "Noto Sans SC", sans-serif'
const DEFAULT_FONT_SIZE = 14
const DEFAULT_MAX_WIDTH = 200
const PADDING = 12

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Draws an array of speech bubbles onto the given Canvas context.
 *
 * @param ctx     Canvas 2D context (already transformed to page coordinates)
 * @param bubbles Bubble descriptors (coordinates are relative to slotBounds)
 * @param slotBounds Absolute pixel bounds of the parent panel slot
 * @returns Bounding boxes of rendered bubbles (absolute px)
 */
export function drawBubbles(
  ctx: CanvasRenderingContext2D,
  bubbles: SpeechBubble[],
  slotBounds: { x: number; y: number; width: number; height: number }
): RenderedBubble[] {
  try {
    const results: RenderedBubble[] = []

    for (let i = 0; i < bubbles.length; i++) {
      const bubble = bubbles[i]
      const fontSize = bubble.fontSize ?? DEFAULT_FONT_SIZE
      const maxWidth = bubble.maxWidth ?? DEFAULT_MAX_WIDTH

      // Resolve position (auto-position if missing)
      const posX = bubble.x ?? autoX(i, bubbles.length)
      const posY = bubble.y ?? autoY(i, bubbles.length)

      const absCx = slotBounds.x + posX * slotBounds.width
      const absCy = slotBounds.y + posY * slotBounds.height

      // Measure text lines
      const lines = wrapText(ctx, bubble.text, fontSize, maxWidth)
      const lineHeight = fontSize * 1.4
      const textBlockHeight = lines.length * lineHeight

      const bubbleW = maxWidth + PADDING * 2
      const bubbleH = textBlockHeight + PADDING * 2
      const bx = absCx - bubbleW / 2
      const by = absCy - bubbleH / 2

      // Draw bubble background by type
      ctx.save()
      switch (bubble.type) {
        case 'speech':
          drawSpeechBubble(ctx, bx, by, bubbleW, bubbleH, bubble.tailDirection ?? 'bottom')
          break
        case 'thought':
          drawThoughtBubble(ctx, bx, by, bubbleW, bubbleH, bubble.tailDirection ?? 'bottom')
          break
        case 'narration':
          drawNarrationBox(ctx, bx, by, bubbleW, bubbleH)
          break
        case 'shout':
          drawShoutBubble(ctx, bx, by, bubbleW, bubbleH)
          break
      }

      // Draw text
      ctx.fillStyle = '#000000'
      ctx.font = `${fontSize}px ${CJK_FONT}`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'top'
      for (let li = 0; li < lines.length; li++) {
        const ty = by + PADDING + li * lineHeight
        ctx.fillText(lines[li], absCx, ty)
      }
      ctx.restore()

      results.push({ x: bx, y: by, width: bubbleW, height: bubbleH })
    }

    return results
  } catch (error) {
    _logger.error('drawBubbles failed', error)
    return []
  }
}

// ---------------------------------------------------------------------------
// Auto-positioning helpers
// ---------------------------------------------------------------------------

/** Distribute bubbles horizontally, avoiding the centre region. */
function autoX(index: number, total: number): number {
  if (total === 1) return 0.22
  return index % 2 === 0 ? 0.2 : 0.8
}

/** Stack bubbles vertically in the upper portion of the panel. */
function autoY(index: number, _total: number): number {
  const base = 0.15
  const step = 0.18
  return base + (index % 3) * step
}

// ---------------------------------------------------------------------------
// Text wrapping
// ---------------------------------------------------------------------------

function wrapText(ctx: CanvasRenderingContext2D, text: string, fontSize: number, maxWidth: number): string[] {
  ctx.save()
  ctx.font = `${fontSize}px ${CJK_FONT}`
  const lines: string[] = []
  let current = ''

  for (const ch of text) {
    if (ch === '\n') {
      lines.push(current)
      current = ''
      continue
    }
    const test = current + ch
    if (ctx.measureText(test).width > maxWidth && current.length > 0) {
      lines.push(current)
      current = ch
    } else {
      current = test
    }
  }
  if (current) lines.push(current)
  ctx.restore()
  return lines.length > 0 ? lines : ['']
}

// ---------------------------------------------------------------------------
// Bubble shape renderers
// ---------------------------------------------------------------------------

function drawSpeechBubble(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  tailDir: string
): void {
  const r = 12
  ctx.beginPath()
  roundedRect(ctx, x, y, w, h, r)

  // Tail triangle
  const tailSize = 14
  ctx.moveTo(x + w / 2 - tailSize / 2, y + h)
  switch (tailDir) {
    case 'bottom':
      ctx.lineTo(x + w / 2, y + h + tailSize)
      ctx.lineTo(x + w / 2 + tailSize / 2, y + h)
      break
    case 'left':
      ctx.moveTo(x, y + h / 2 - tailSize / 2)
      ctx.lineTo(x - tailSize, y + h / 2)
      ctx.lineTo(x, y + h / 2 + tailSize / 2)
      break
    case 'right':
      ctx.moveTo(x + w, y + h / 2 - tailSize / 2)
      ctx.lineTo(x + w + tailSize, y + h / 2)
      ctx.lineTo(x + w, y + h / 2 + tailSize / 2)
      break
    case 'top':
      ctx.moveTo(x + w / 2 - tailSize / 2, y)
      ctx.lineTo(x + w / 2, y - tailSize)
      ctx.lineTo(x + w / 2 + tailSize / 2, y)
      break
  }

  ctx.closePath()
  ctx.fillStyle = '#FFFFFF'
  ctx.fill()
  ctx.strokeStyle = '#000000'
  ctx.lineWidth = 2
  ctx.stroke()
}

function drawThoughtBubble(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  tailDir: string
): void {
  const cx = x + w / 2
  const cy = y + h / 2
  const rx = w / 2
  const ry = h / 2

  ctx.beginPath()
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2)
  ctx.closePath()
  ctx.fillStyle = '#FFFFFF'
  ctx.fill()
  ctx.strokeStyle = '#000000'
  ctx.lineWidth = 2
  ctx.stroke()

  // Small circle "tail" dots
  const midDotR = 3
  const smallDotR = 2

  switch (tailDir) {
    case 'bottom':
      ctx.beginPath()
      ctx.arc(cx - 8, y + h + 10, midDotR, 0, Math.PI * 2)
      ctx.arc(cx - 14, y + h + 18, smallDotR, 0, Math.PI * 2)
      break
    case 'top':
      ctx.beginPath()
      ctx.arc(cx - 8, y - 10, midDotR, 0, Math.PI * 2)
      ctx.arc(cx - 14, y - 18, smallDotR, 0, Math.PI * 2)
      break
    case 'left':
      ctx.beginPath()
      ctx.arc(x - 10, cy + 8, midDotR, 0, Math.PI * 2)
      ctx.arc(x - 18, cy + 14, smallDotR, 0, Math.PI * 2)
      break
    case 'right':
      ctx.beginPath()
      ctx.arc(x + w + 10, cy + 8, midDotR, 0, Math.PI * 2)
      ctx.arc(x + w + 18, cy + 14, smallDotR, 0, Math.PI * 2)
      break
  }

  ctx.fillStyle = '#FFFFFF'
  ctx.fill()
  ctx.strokeStyle = '#000000'
  ctx.lineWidth = 1.5
  ctx.stroke()
}

function drawNarrationBox(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  ctx.fillStyle = 'rgba(255, 243, 200, 0.9)'
  ctx.fillRect(x, y, w, h)
  ctx.strokeStyle = '#BFA24E'
  ctx.lineWidth = 2
  ctx.strokeRect(x, y, w, h)
}

function drawShoutBubble(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  const cx = x + w / 2
  const cy = y + h / 2
  const rx = w / 2
  const ry = h / 2
  const spikes = 12
  const innerRatio = 0.8

  ctx.beginPath()
  for (let i = 0; i < spikes * 2; i++) {
    const angle = (Math.PI * 2 * i) / (spikes * 2) - Math.PI / 2
    const isOuter = i % 2 === 0
    const r = isOuter ? 1 : innerRatio
    const px = cx + Math.cos(angle) * rx * r
    const py = cy + Math.sin(angle) * ry * r
    if (i === 0) {
      ctx.moveTo(px, py)
    } else {
      ctx.lineTo(px, py)
    }
  }
  ctx.closePath()
  ctx.fillStyle = '#FFFDE7'
  ctx.fill()
  ctx.strokeStyle = '#000000'
  ctx.lineWidth = 2.5
  ctx.stroke()
}

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

function roundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.moveTo(x + r, y)
  ctx.lineTo(x + w - r, y)
  ctx.quadraticCurveTo(x + w, y, x + w, y + r)
  ctx.lineTo(x + w, y + h - r)
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
  ctx.lineTo(x + r, y + h)
  ctx.quadraticCurveTo(x, y + h, x, y + h - r)
  ctx.lineTo(x, y + r)
  ctx.quadraticCurveTo(x, y, x + r, y)
}
