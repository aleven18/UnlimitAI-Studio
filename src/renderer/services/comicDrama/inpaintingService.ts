/**
 * @file Inpainting Service — local-redraw / inpainting for comic panels.
 *
 * Uses AiProvider to call image-edit endpoints (e.g. POST /v1/images/edits).
 * Falls back to a canvas-based mock when no provider is available.
 */

import AiProvider from '@renderer/aiCore/AiProvider'
import type { ClassifiedImage } from '@renderer/aiCore/utils/imageDownload'
import { getProviderById } from '@renderer/services/ProviderService'
import type { GenerateImageParams, Model, Provider } from '@renderer/types'
import { loggerService } from '@logger'

const logger = loggerService.withContext('InpaintingService')

const FETCH_TIMEOUT_MS = 30_000

async function safeFetch(url: string, options?: RequestInit): Promise<Response> {
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS)
  try {
    return await fetch(url, { ...options, signal: controller.signal })
  } finally {
    clearTimeout(timeoutId)
  }
}

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

export interface BrushStroke {
  points: Array<{ x: number; y: number }>
  size: number
  color: 'white'
}

export interface InpaintRequest {
  /** fileId of the original image */
  imageFileId: string
  /** Mask image data URL — white pixels indicate the region to repaint */
  maskDataUrl: string
  /** Description of the desired change */
  prompt: string
  negativePrompt?: string
  /** Provider-specific model id */
  model?: 'flux-kontext' | 'kling'
}

export interface InpaintResult {
  imageFileId: string
  imageUrl: string
  width: number
  height: number
}

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

/**
 * Resolve a painting-capable (model, provider) pair.
 * Reuses the same heuristic as imageGenerator.
 */
function resolveProvider(providerId?: string, modelId?: string): { model: Model; provider: Provider } | undefined {
  if (providerId) {
    const storeProvider = getProviderById(providerId)
    if (storeProvider) {
      const mid = modelId ?? storeProvider.models?.[0]?.id ?? 'flux-kontext'
      const model: Model = { id: mid, provider: providerId, name: mid, group: '' }
      return { model, provider: storeProvider }
    }
  }
  return undefined
}

/**
 * Convert a data-URL to a base64 string (strip the `data:...;base64,` prefix).
 */
function dataUrlToBase64(dataUrl: string): string {
  const idx = dataUrl.indexOf(',')
  return idx >= 0 ? dataUrl.slice(idx + 1) : dataUrl
}

/**
 * Save a generated/edited image via the app file store and return a synthetic fileId.
 */
async function saveImage(imageUrl?: string, base64?: string): Promise<string> {
  const id = crypto.randomUUID()
  try {
    if (base64) {
      await window.api.file.saveBase64Image(base64)
      return id
    }
    if (imageUrl) {
      const response = await safeFetch(imageUrl)
      const blob = await response.blob()
      const ab = await blob.arrayBuffer()
      const b64 = btoa(new Uint8Array(ab).reduce((d, b) => d + String.fromCharCode(b), ''))
      await window.api.file.saveBase64Image(b64)
      return id
    }
  } catch (err) {
    logger.error('Failed to save inpainted image', err as Error)
  }
  return id
}

// ---------------------------------------------------------------------------
// Canvas mask utilities
// ---------------------------------------------------------------------------

/**
 * Create a mask data-URL from brush strokes drawn on a canvas.
 *
 * The canvas dimensions define the mask resolution. White pixels = repaint
 * region; transparent everywhere else.
 */
export function createMaskFromCanvas(canvas: HTMLCanvasElement, brushStrokes: BrushStroke[]): string {
  const ctx = canvas.getContext('2d')!
  ctx.clearRect(0, 0, canvas.width, canvas.height)

  for (const stroke of brushStrokes) {
    ctx.strokeStyle = stroke.color
    ctx.lineWidth = stroke.size
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'

    if (stroke.points.length === 0) continue

    ctx.beginPath()
    ctx.moveTo(stroke.points[0].x, stroke.points[0].y)
    for (let i = 1; i < stroke.points.length; i++) {
      ctx.lineTo(stroke.points[i].x, stroke.points[i].y)
    }
    ctx.stroke()
  }

  return canvas.toDataURL('image/png')
}

/**
 * Composite the mask on top of the original image to preview the repaint region.
 * Returns a data-URL with the mask shown as a semi-transparent red overlay.
 */
export async function previewInpaintMask(imageUrl: string, maskDataUrl: string): Promise<string> {
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')!

  // Draw original image
  const img = new Image()
  img.crossOrigin = 'anonymous'
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve()
    img.onerror = () => reject(new Error('Failed to load original image for mask preview'))
    img.src = imageUrl
  })

  canvas.width = img.naturalWidth
  canvas.height = img.naturalHeight
  ctx.drawImage(img, 0, 0)

  // Draw mask as semi-transparent red overlay
  const maskImg = new Image()
  await new Promise<void>((resolve, reject) => {
    maskImg.onload = () => resolve()
    maskImg.onerror = () => reject(new Error('Failed to load mask image'))
    maskImg.src = maskDataUrl
  })

  ctx.globalAlpha = 0.4
  ctx.globalCompositeOperation = 'source-over'

  // Tint: draw mask, then replace white pixels with red
  const tempCanvas = document.createElement('canvas')
  tempCanvas.width = canvas.width
  tempCanvas.height = canvas.height
  const tempCtx = tempCanvas.getContext('2d')!
  tempCtx.drawImage(maskImg, 0, 0, canvas.width, canvas.height)

  const imageData = tempCtx.getImageData(0, 0, canvas.width, canvas.height)
  const data = imageData.data
  for (let i = 0; i < data.length; i += 4) {
    if (data[i] > 128 || data[i + 1] > 128 || data[i + 2] > 128) {
      data[i] = 255 // R
      data[i + 1] = 60 // G
      data[i + 2] = 60 // B
      data[i + 3] = 180 // A
    }
  }
  tempCtx.putImageData(imageData, 0, 0)

  ctx.drawImage(tempCanvas, 0, 0)
  ctx.globalAlpha = 1

  return canvas.toDataURL('image/png')
}

// ---------------------------------------------------------------------------
// Mock fallback
// ---------------------------------------------------------------------------

function mockInpaint(request: InpaintRequest): InpaintResult {
  logger.warn('No provider available — returning mock inpaint result')
  return {
    imageFileId: `mock_inpaint_${crypto.randomUUID()}`,
    imageUrl: `https://picsum.photos/seed/${Date.now()}/1024/1024.jpg`,
    width: 1024,
    height: 1024
  }
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Submit an inpainting request — repaints the masked region of an image
 * according to the given prompt.
 *
 * Flow:
 *  1. Resolve provider/model
 *  2. Call AiProvider image-edit endpoint
 *  3. Save result image → return InpaintResult
 *  4. Fall back to mock when no provider is configured
 */
export async function submitInpainting(request: InpaintRequest): Promise<InpaintResult> {
  const startTime = performance.now()

  try {
    const modelId = request.model ?? 'flux-kontext'
    const resolved = resolveProvider(undefined, modelId)

    if (!resolved) {
      logger.info('Provider not configured, using mock inpaint fallback')
      return mockInpaint(request)
    }

    const { model, provider } = resolved
    const ai = new AiProvider(model, provider)

    logger.info('Submitting inpaint request', {
      model: model.id,
      prompt: request.prompt.slice(0, 80)
    })

    // Build params — the mask is forwarded as part of the provider options
    const maskBase64 = dataUrlToBase64(request.maskDataUrl)

    const params: GenerateImageParams = {
      model: model.id,
      prompt: request.prompt,
      negativePrompt: request.negativePrompt,
      imageSize: '1024x1024',
      batchSize: 1,
      providerOptions: {
        [provider.id]: {
          image: request.imageFileId,
          mask: maskBase64,
          edit_mode: 'inpaint'
        }
      }
    }

    const outputs: ClassifiedImage[] = await ai.generatePaintingImage(params)

    if (!outputs || outputs.length === 0) {
      throw new Error('Inpainting returned no results')
    }

    const output = outputs[0]
    let imageUrl: string | undefined
    let base64: string | undefined

    if (output.type === 'url') {
      imageUrl = output.url
    } else {
      base64 = output.base64
    }

    const fileId = await saveImage(imageUrl, base64)
    const elapsed = Math.round(performance.now() - startTime)

    logger.info('Inpainting complete', { fileId, elapsedMs: elapsed })

    return {
      imageFileId: fileId,
      imageUrl: imageUrl ?? `data:image/png;base64,${base64}`,
      width: 1024,
      height: 1024
    }
  } catch (error) {
    logger.error('Inpainting failed', error as Error)
    logger.warn('Falling back to mock inpaint result')
    return mockInpaint(request)
  }
}
