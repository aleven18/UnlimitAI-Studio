/**
 * @file Transitions — built-in transition-effect library for comic-drama video
 * rendering.
 *
 * Provides six transition types, each rendered on a Canvas 2D context as a
 * function of a 0→1 progress value.
 */

import { loggerService } from '@logger'

const logger = loggerService.withContext('Transitions')

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

export interface Transition {
  id: string
  name: string // e.g. "淡入淡出", "推入"
  type: 'fade' | 'slide' | 'zoom' | 'dissolve' | 'wipe' | 'flash'
  duration: number // seconds, default 0.5
  direction?: 'left' | 'right' | 'up' | 'down' // for slide / wipe
  easing?: 'linear' | 'ease-in' | 'ease-out' | 'ease-in-out'
}

export interface TransitionFrame {
  fromImage: HTMLImageElement
  toImage: HTMLImageElement
  progress: number // 0-1
}

// ---------------------------------------------------------------------------
// Built-in transitions
// ---------------------------------------------------------------------------

const BUILT_IN_TRANSITIONS: Transition[] = [
  {
    id: 'fade',
    name: '淡入淡出',
    type: 'fade',
    duration: 0.5,
    easing: 'ease-in-out'
  },
  {
    id: 'slide-left',
    name: '左推入',
    type: 'slide',
    duration: 0.6,
    direction: 'left',
    easing: 'ease-out'
  },
  {
    id: 'slide-right',
    name: '右推入',
    type: 'slide',
    duration: 0.6,
    direction: 'right',
    easing: 'ease-out'
  },
  {
    id: 'zoom',
    name: '缩放',
    type: 'zoom',
    duration: 0.5,
    easing: 'ease-in-out'
  },
  {
    id: 'dissolve',
    name: '溶解',
    type: 'dissolve',
    duration: 0.8,
    easing: 'linear'
  },
  {
    id: 'wipe',
    name: '擦除',
    type: 'wipe',
    duration: 0.5,
    direction: 'left',
    easing: 'ease-in-out'
  }
]

// ---------------------------------------------------------------------------
// Easing helpers
// ---------------------------------------------------------------------------

function applyEasing(t: number, easing: Transition['easing']): number {
  switch (easing) {
    case 'ease-in':
      return t * t
    case 'ease-out':
      return t * (2 - t)
    case 'ease-in-out':
      return t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t
    default:
      return t
  }
}

// ---------------------------------------------------------------------------
// Transition renderers (per-type)
// ---------------------------------------------------------------------------

/** Cross-fade: alpha blend from→to */
function renderFade(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  from: HTMLImageElement,
  to: HTMLImageElement,
  p: number
): void {
  ctx.globalAlpha = 1
  ctx.drawImage(from, 0, 0, w, h)
  ctx.globalAlpha = p
  ctx.drawImage(to, 0, 0, w, h)
  ctx.globalAlpha = 1
}

/** Slide: from slides out, to slides in */
function renderSlide(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  from: HTMLImageElement,
  to: HTMLImageElement,
  p: number,
  direction: Transition['direction']
): void {
  ctx.clearRect(0, 0, w, h)

  switch (direction) {
    case 'right':
      ctx.drawImage(from, w * p, 0, w, h)
      ctx.drawImage(to, -w * (1 - p), 0, w, h)
      break
    case 'up':
      ctx.drawImage(from, 0, -h * p, w, h)
      ctx.drawImage(to, 0, h * (1 - p), w, h)
      break
    case 'down':
      ctx.drawImage(from, 0, h * p, w, h)
      ctx.drawImage(to, 0, -h * (1 - p), w, h)
      break
    default: // 'left'
      ctx.drawImage(from, -w * p, 0, w, h)
      ctx.drawImage(to, w * (1 - p), 0, w, h)
  }
}

/** Zoom: from scales up and fades, to scales down in */
function renderZoom(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  from: HTMLImageElement,
  to: HTMLImageElement,
  p: number
): void {
  ctx.clearRect(0, 0, w, h)

  // From: scale 1 → 1.5, fade out
  const fromScale = 1 + p * 0.5
  const fromAlpha = 1 - p
  ctx.globalAlpha = Math.max(0, fromAlpha)
  const fW = w * fromScale
  const fH = h * fromScale
  ctx.drawImage(from, (w - fW) / 2, (h - fH) / 2, fW, fH)

  // To: scale 1.5 → 1, fade in
  const toScale = 1.5 - p * 0.5
  ctx.globalAlpha = p
  const tW = w * toScale
  const tH = h * toScale
  ctx.drawImage(to, (w - tW) / 2, (h - tH) / 2, tW, tH)

  ctx.globalAlpha = 1
}

/** Dissolve: random-block pixel replacement */
function renderDissolve(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  from: HTMLImageElement,
  to: HTMLImageElement,
  p: number
): void {
  // Draw both into off-screen canvases, then composite block-by-block
  ctx.clearRect(0, 0, w, h)
  ctx.drawImage(from, 0, 0, w, h)

  // Use a deterministic "random" seed based on block position so the
  // dissolve pattern is consistent across frames.
  const blockSize = 16
  const cols = Math.ceil(w / blockSize)
  const rows = Math.ceil(h / blockSize)
  const threshold = p

  // Clip the "to" image through the revealed blocks
  ctx.save()
  ctx.beginPath()
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      // Simple hash for deterministic pseudo-random per block
      const hash = ((col * 7919 + row * 104729 + 31) % 1000) / 1000
      if (hash <= threshold) {
        ctx.rect(col * blockSize, row * blockSize, blockSize, blockSize)
      }
    }
  }
  ctx.clip()
  ctx.drawImage(to, 0, 0, w, h)
  ctx.restore()
}

/** Wipe: reveal to-image left→right with a hard edge */
function renderWipe(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  from: HTMLImageElement,
  to: HTMLImageElement,
  p: number
): void {
  ctx.clearRect(0, 0, w, h)
  ctx.drawImage(from, 0, 0, w, h)

  // Clip the to-image to the revealed portion
  ctx.save()
  ctx.beginPath()
  ctx.rect(0, 0, w * p, h)
  ctx.clip()
  ctx.drawImage(to, 0, 0, w, h)
  ctx.restore()
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Return all built-in transition presets.
 */
export function getTransitions(): Transition[] {
  return BUILT_IN_TRANSITIONS
}

/**
 * Render a single transition frame onto a Canvas context.
 *
 * @param ctx       Target canvas 2D context (assumed to be sized to width×height)
 * @param transition Transition descriptor
 * @param fromImage Source image (exiting)
 * @param toImage   Destination image (entering)
 * @param progress  0→1 transition progress
 */
export function renderTransitionFrame(
  ctx: CanvasRenderingContext2D,
  transition: Transition,
  fromImage: HTMLImageElement,
  toImage: HTMLImageElement,
  progress: number
): void {
  try {
    const w = ctx.canvas.width
    const h = ctx.canvas.height
    const p = Math.max(0, Math.min(1, progress))
    const easedP = applyEasing(p, transition.easing)

    switch (transition.type) {
      case 'fade':
        renderFade(ctx, w, h, fromImage, toImage, easedP)
        break
      case 'slide':
        renderSlide(ctx, w, h, fromImage, toImage, easedP, transition.direction ?? 'left')
        break
      case 'zoom':
        renderZoom(ctx, w, h, fromImage, toImage, easedP)
        break
      case 'dissolve':
        renderDissolve(ctx, w, h, fromImage, toImage, easedP)
        break
      case 'wipe':
        renderWipe(ctx, w, h, fromImage, toImage, easedP)
        break
      case 'flash': {
        // Flash: quick white flash overlay at midpoint
        ctx.clearRect(0, 0, w, h)
        ctx.drawImage(fromImage, 0, 0, w, h)
        // White overlay peaks at p=0.5
        const flashAlpha = 1 - Math.abs(p - 0.5) * 2
        ctx.globalAlpha = flashAlpha
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(0, 0, w, h)
        // Blend in to-image after midpoint
        if (p > 0.5) {
          ctx.globalAlpha = easedP
          ctx.drawImage(toImage, 0, 0, w, h)
        }
        ctx.globalAlpha = 1
        break
      }
      default:
        logger.warn('Unknown transition type, falling back to fade', { type: transition.type })
        renderFade(ctx, w, h, fromImage, toImage, easedP)
    }
  } catch (error) {
    logger.error('renderTransitionFrame failed', error)
    // Best-effort: draw the to-image at current progress
    try {
      ctx.globalAlpha = Math.max(0, Math.min(1, progress))
      ctx.drawImage(toImage, 0, 0, ctx.canvas.width, ctx.canvas.height)
      ctx.globalAlpha = 1
    } catch {
      // Silently give up if canvas is broken
    }
  }
}

/**
 * Generate an array of progress values for a given transition and fps.
 *
 * Useful for pre-computing the frame list before rendering.
 */
export function generateTransitionFrames(transition: Transition, fps: number = 30): Array<{ progress: number }> {
  const frameCount = Math.max(1, Math.round(transition.duration * fps))
  const frames: Array<{ progress: number }> = []

  for (let i = 0; i <= frameCount; i++) {
    frames.push({ progress: i / frameCount })
  }

  return frames
}
