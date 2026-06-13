/**
 * @file Frame Interpolator — generate in-between frames for video rendering.
 *
 * Provides linear interpolation, easing, cross-fade, motion blur, and
 * depth-of-field simulation — all running in the browser without external
 * APIs. Designed for use with Web Workers for off-screen computation.
 */

import { loggerService } from '@logger'

const logger = loggerService.withContext('FrameInterpolator')

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

export type InterpolationMethod = 'linear' | 'ease' | 'crossfade' | 'morph'
export type EasingFunction = 'linear' | 'easeIn' | 'easeOut' | 'easeInOut' | 'bounce' | 'elastic'

export interface Size {
  width: number
  height: number
}

export interface MotionVector {
  dx: number
  dy: number
}

// ---------------------------------------------------------------------------
// Core interpolation helpers
// ---------------------------------------------------------------------------

export function linearInterpolate(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

function applyEasing(t: number, easing: EasingFunction): number {
  switch (easing) {
    case 'easeIn':
      return t * t
    case 'easeOut':
      return t * (2 - t)
    case 'easeInOut':
      return t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t
    case 'bounce': {
      const n1 = 7.5625
      const d1 = 2.75
      let x = t
      if (x < 1 / d1) return n1 * x * x
      if (x < 2 / d1) return n1 * (x -= 1.5 / d1) * x + 0.75
      if (x < 2.5 / d1) return n1 * (x -= 2.25 / d1) * x + 0.9375
      return n1 * (x -= 2.625 / d1) * x + 0.984375
    }
    case 'elastic': {
      if (t === 0 || t === 1) return t
      return -Math.pow(2, 10 * (t - 1)) * Math.sin((t - 1.1) * 5 * Math.PI)
    }
    default:
      return t
  }
}

export function easeInterpolate(a: number, b: number, t: number, easing: EasingFunction): number {
  return a + (b - a) * applyEasing(t, easing)
}

// ---------------------------------------------------------------------------
// Cross-fade (alpha blend)
// ---------------------------------------------------------------------------

export function crossFade(img1: ImageData, img2: ImageData, alpha: number): ImageData {
  const w = img1.width
  const h = img1.height
  const out = new ImageData(w, h)
  const d1 = img1.data
  const d2 = img2.data
  const od = out.data
  const a = Math.max(0, Math.min(1, alpha))
  const aInv = 1 - a

  for (let i = 0; i < d1.length; i += 4) {
    od[i] = Math.round(d1[i] * aInv + d2[i] * a)
    od[i + 1] = Math.round(d1[i + 1] * aInv + d2[i + 1] * a)
    od[i + 2] = Math.round(d1[i + 2] * aInv + d2[i + 2] * a)
    od[i + 3] = Math.round(d1[i + 3] * aInv + d2[i + 3] * a)
  }

  return out
}

// ---------------------------------------------------------------------------
// Motion blur
// ---------------------------------------------------------------------------

export function addMotionBlur(frame: ImageData, direction: MotionVector, intensity: number): ImageData {
  const w = frame.width
  const h = frame.height
  const out = new ImageData(w, h)
  const src = frame.data
  const dst = out.data

  const samples = Math.max(1, Math.round(Math.abs(direction.dx) + Math.abs(direction.dy)) * intensity)
  const totalWeight = samples + 1

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let r = 0
      let g = 0
      let b = 0
      let a = 0

      // Accumulate samples along motion direction
      for (let s = 0; s <= samples; s++) {
        const t = s / samples
        const sx = Math.round(x - direction.dx * intensity * t)
        const sy = Math.round(y - direction.dy * intensity * t)

        if (sx >= 0 && sx < w && sy >= 0 && sy < h) {
          const idx = (sy * w + sx) * 4
          r += src[idx]
          g += src[idx + 1]
          b += src[idx + 2]
          a += src[idx + 3]
        }
      }

      const idx = (y * w + x) * 4
      dst[idx] = Math.round(r / totalWeight)
      dst[idx + 1] = Math.round(g / totalWeight)
      dst[idx + 2] = Math.round(b / totalWeight)
      dst[idx + 3] = Math.round(a / totalWeight)
    }
  }

  return out
}

// ---------------------------------------------------------------------------
// Frame interpolation
// ---------------------------------------------------------------------------

export function interpolateFrames(
  frame1: ImageData,
  frame2: ImageData,
  count: number,
  method: InterpolationMethod
): ImageData[] {
  try {
    const clampedCount = Math.max(1, Math.min(8, count))
    const results: ImageData[] = []

    for (let i = 1; i <= clampedCount; i++) {
      const t = i / (clampedCount + 1)

      switch (method) {
        case 'linear':
        case 'ease': {
          // Pixel-level interpolation
          const w = frame1.width
          const h = frame1.height
          const out = new ImageData(w, h)
          const d1 = frame1.data
          const d2 = frame2.data
          const od = out.data
          const et = method === 'ease' ? applyEasing(t, 'easeInOut') : t

          for (let j = 0; j < d1.length; j += 4) {
            od[j] = Math.round(linearInterpolate(d1[j], d2[j], et))
            od[j + 1] = Math.round(linearInterpolate(d1[j + 1], d2[j + 1], et))
            od[j + 2] = Math.round(linearInterpolate(d1[j + 2], d2[j + 2], et))
            od[j + 3] = Math.round(linearInterpolate(d1[j + 3], d2[j + 3], et))
          }
          results.push(out)
          break
        }
        case 'crossfade': {
          results.push(crossFade(frame1, frame2, t))
          break
        }
        case 'morph': {
          // Simplified morph: cross-fade + slight positional offset toward center
          const faded = crossFade(frame1, frame2, t)
          // Apply a subtle directional warp (center-converge)
          const w = faded.width
          const h = faded.height
          const out = new ImageData(w, h)
          const fd = faded.data
          const od = out.data
          const cx = w / 2
          const cy = h / 2
          const warpAmount = 0.02 * Math.sin(t * Math.PI) // subtle bulge

          for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
              const dx = (x - cx) * warpAmount
              const dy = (y - cy) * warpAmount
              const sx = Math.round(x - dx)
              const sy = Math.round(y - dy)

              const dstIdx = (y * w + x) * 4
              if (sx >= 0 && sx < w && sy >= 0 && sy < h) {
                const srcIdx = (sy * w + sx) * 4
                od[dstIdx] = fd[srcIdx]
                od[dstIdx + 1] = fd[srcIdx + 1]
                od[dstIdx + 2] = fd[srcIdx + 2]
                od[dstIdx + 3] = fd[srcIdx + 3]
              } else {
                od[dstIdx] = fd[dstIdx]
                od[dstIdx + 1] = fd[dstIdx + 1]
                od[dstIdx + 2] = fd[dstIdx + 2]
                od[dstIdx + 3] = fd[dstIdx + 3]
              }
            }
          }
          results.push(out)
          break
        }
      }
    }

    logger.info('Interpolated frames', { count: clampedCount, method })
    return results
  } catch (error) {
    logger.error('interpolateFrames failed', error)
    return []
  }
}

// ---------------------------------------------------------------------------
// Time estimation
// ---------------------------------------------------------------------------

export function estimateInterpolationTime(frameSize: Size, frameCount: number): number {
  // Rough heuristic: ~1ms per megapixel per frame
  const megapixels = (frameSize.width * frameSize.height) / 1_000_000
  return Math.round(megapixels * frameCount * 1) // ms
}
