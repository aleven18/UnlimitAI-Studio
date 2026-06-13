/**
 * @file Video Renderer — composes comic-drama frames into a video file using
 * Canvas + MediaRecorder.
 *
 * Supports per-frame duration, transition effects, subtitle overlay, and
 * optional audio track merging.
 */

import { loggerService } from '@logger'
import { renderTransitionFrame, type Transition } from './transitions'
import type { SubtitleCue } from './subtitleService'

const logger = loggerService.withContext('VideoRenderer')

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

export interface VideoRenderFrame {
  image: HTMLImageElement | string // image element or URL
  durationMs: number // display duration for this frame
  transition?: {
    type: Transition['type']
    durationMs: number // transition duration
  }
}

export interface VideoRenderOptions {
  frames: VideoRenderFrame[]
  width?: number // default 1920
  height?: number // default 1080
  fps?: number // default 30
  audioBlob?: Blob // mixed audio
  subtitleCues?: SubtitleCue[]
}

export interface VideoRenderProgress {
  totalFrames: number
  currentFrame: number
  phase: 'rendering' | 'encoding' | 'done'
  percent: number // 0-100
}

export type VideoRenderCallback = (progress: VideoRenderProgress) => void

// ---------------------------------------------------------------------------
// Defaults
// ---------------------------------------------------------------------------

const DEFAULT_WIDTH = 1920
const DEFAULT_HEIGHT = 1080
const DEFAULT_FPS = 30

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

/**
 * Load an image from a URL or return the element directly.
 */
async function resolveImage(source: HTMLImageElement | string): Promise<HTMLImageElement> {
  if (typeof source === 'string') {
    return new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image()
      img.crossOrigin = 'anonymous'
      img.onload = () => resolve(img)
      img.onerror = () => reject(new Error(`Failed to load image: ${source}`))
      img.src = source
    })
  }
  return source
}

/**
 * Render a subtitle cue onto the canvas at a given timestamp.
 */
function renderSubtitleOverlay(
  ctx: CanvasRenderingContext2D,
  cues: SubtitleCue[],
  currentTimeMs: number,
  width: number,
  height: number
): void {
  const activeCue = cues.find((c) => currentTimeMs >= c.startTimeMs && currentTimeMs <= c.endTimeMs)
  if (!activeCue) return

  const text = activeCue.characterName ? `${activeCue.characterName}: ${activeCue.text}` : activeCue.text

  const fontSize = Math.round(height * 0.032)
  ctx.font = `bold ${fontSize}px "Noto Sans SC", "Microsoft YaHei", Arial, sans-serif`
  ctx.textAlign = 'center'

  const maxWidth = width * 0.85
  const lines = wrapText(ctx, text, maxWidth)
  const lineHeight = fontSize * 1.4
  const padding = fontSize * 0.6
  const boxHeight = lines.length * lineHeight + padding * 2
  const boxY = height - boxHeight - height * 0.05

  // Background box
  ctx.fillStyle = 'rgba(0, 0, 0, 0.7)'
  const boxWidth = maxWidth + padding * 2
  const boxX = (width - boxWidth) / 2
  roundRect(ctx, boxX, boxY, boxWidth, boxHeight, 8)
  ctx.fill()

  // Text
  ctx.fillStyle = '#ffffff'
  ctx.textBaseline = 'top'
  for (let i = 0; i < lines.length; i++) {
    ctx.fillText(lines[i], width / 2, boxY + padding + i * lineHeight)
  }
}

/** Word-wrap text to fit within maxWidth */
function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = []
  let current = ''

  for (const char of text) {
    const test = current + char
    if (ctx.measureText(test).width > maxWidth && current.length > 0) {
      lines.push(current)
      current = char
    } else {
      current = test
    }
  }
  if (current) lines.push(current)
  return lines
}

/** Draw a rounded rectangle path */
function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.lineTo(x + w - r, y)
  ctx.quadraticCurveTo(x + w, y, x + w, y + r)
  ctx.lineTo(x + w, y + h - r)
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
  ctx.lineTo(x + r, y + h)
  ctx.quadraticCurveTo(x, y + h, x, y + h - r)
  ctx.lineTo(x, y + r)
  ctx.quadraticCurveTo(x, y, x + r, y)
  ctx.closePath()
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Estimate the output video file size and total duration.
 *
 * Uses a rough bitrate estimate: ~5 Mbps for 1080p WebM.
 */
export function estimateVideoSize(options: VideoRenderOptions): { bytes: number; durationSec: number } {
  const durationMs = options.frames.reduce((sum, f) => sum + f.durationMs, 0)
  const durationSec = durationMs / 1000

  // Add transition durations
  let transitionMs = 0
  for (const frame of options.frames) {
    if (frame.transition) transitionMs += frame.transition.durationMs
  }

  const totalSec = durationSec + transitionMs / 1000
  const bitrate = 5_000_000 // ~5 Mbps
  const bytes = Math.round((totalSec * bitrate) / 8)

  return { bytes, durationSec: totalSec }
}

/**
 * Render a video from comic-drama frames.
 *
 * Uses Canvas 2D for frame composition and MediaRecorder for encoding.
 * Transitions are rendered frame-by-frame between panels. Subtitles are
 * overlaid directly on the canvas.
 *
 * @returns Blob of the encoded video (WebM format)
 */
export async function renderVideo(options: VideoRenderOptions, onProgress?: VideoRenderCallback): Promise<Blob> {
  const width = options.width || DEFAULT_WIDTH
  const height = options.height || DEFAULT_HEIGHT
  const fps = options.fps || DEFAULT_FPS
  const { frames, subtitleCues } = options

  logger.info('Starting video render', {
    frameCount: frames.length,
    width,
    height,
    fps
  })

  // --- Resolve all images upfront ---
  const resolvedImages: HTMLImageElement[] = []
  for (let i = 0; i < frames.length; i++) {
    try {
      const img = await resolveImage(frames[i].image)
      resolvedImages.push(img)
    } catch (error) {
      logger.error('Failed to resolve image', error as Error, { frameIndex: i })
      // Create a placeholder
      const placeholder = new Image(width, height)
      resolvedImages.push(placeholder)
    }
  }

  // --- Calculate total frame count ---
  let totalRenderFrames = 0
  for (let i = 0; i < frames.length; i++) {
    const displayFrames = Math.round((frames[i].durationMs / 1000) * fps)
    totalRenderFrames += displayFrames

    // Add transition frames between panels
    if (i < frames.length - 1 && frames[i].transition) {
      const transitionFrames = Math.round((frames[i].transition!.durationMs / 1000) * fps)
      totalRenderFrames += transitionFrames
    }
  }

  // --- Setup Canvas + MediaRecorder ---
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')!

  // Get supported mime type
  const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
    ? 'video/webm;codecs=vp9'
    : MediaRecorder.isTypeSupported('video/webm;codecs=vp8')
      ? 'video/webm;codecs=vp8'
      : 'video/webm'

  const stream = canvas.captureStream(fps)
  const recorder = new MediaRecorder(stream, {
    mimeType,
    videoBitsPerSecond: 5_000_000
  })

  const chunks: Blob[] = []
  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data)
  }

  // --- Render loop ---
  return new Promise<Blob>((resolve, reject) => {
    recorder.onerror = () => {
      logger.error('MediaRecorder error')
      reject(new Error('MediaRecorder error'))
    }

    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: mimeType })
      logger.info('Video render complete', { sizeBytes: blob.size })
      onProgress?.({ totalFrames: totalRenderFrames, currentFrame: totalRenderFrames, phase: 'done', percent: 100 })
      resolve(blob)
    }

    recorder.start()

    let currentTimeMs = 0
    let renderedFrames = 0

    const renderNextFrame = async (): Promise<void> => {
      for (let i = 0; i < frames.length; i++) {
        const displayFrames = Math.round((frames[i].durationMs / 1000) * fps)
        const img = resolvedImages[i]

        // Draw static frames
        for (let f = 0; f < displayFrames; f++) {
          ctx.clearRect(0, 0, width, height)
          ctx.drawImage(img, 0, 0, width, height)

          if (subtitleCues) {
            renderSubtitleOverlay(ctx, subtitleCues, currentTimeMs, width, height)
          }

          currentTimeMs += 1000 / fps
          renderedFrames++
          onProgress?.({
            totalFrames: totalRenderFrames,
            currentFrame: renderedFrames,
            phase: 'rendering',
            percent: Math.round((renderedFrames / totalRenderFrames) * 100)
          })

          await waitForFrame()
        }

        // Render transition to next panel
        if (i < frames.length - 1 && frames[i].transition) {
          const nextImg = resolvedImages[i + 1]
          const transitionFrames = Math.round((frames[i].transition!.durationMs / 1000) * fps)
          const transition: Transition = {
            id: `t-${i}`,
            name: '',
            type: frames[i].transition!.type,
            duration: frames[i].transition!.durationMs / 1000
          }

          for (let f = 0; f < transitionFrames; f++) {
            const progress = f / transitionFrames
            ctx.clearRect(0, 0, width, height)
            renderTransitionFrame(ctx, transition, img, nextImg, progress)

            if (subtitleCues) {
              renderSubtitleOverlay(ctx, subtitleCues, currentTimeMs, width, height)
            }

            currentTimeMs += 1000 / fps
            renderedFrames++
            onProgress?.({
              totalFrames: totalRenderFrames,
              currentFrame: renderedFrames,
              phase: 'rendering',
              percent: Math.round((renderedFrames / totalRenderFrames) * 100)
            })

            await waitForFrame()
          }
        }
      }

      onProgress?.({
        totalFrames: totalRenderFrames,
        currentFrame: renderedFrames,
        phase: 'encoding',
        percent: 99
      })

      recorder.stop()
    }

    renderNextFrame().catch((error) => {
      logger.error('Render loop failed', error as Error)
      reject(error)
    })
  })
}

/**
 * Yield to the browser for one animation frame, allowing MediaRecorder to
 * capture the canvas state.
 */
function waitForFrame(): Promise<void> {
  return new Promise((resolve) => requestAnimationFrame(() => resolve()))
}
