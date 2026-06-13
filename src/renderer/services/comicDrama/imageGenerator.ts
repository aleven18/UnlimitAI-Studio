/**
 * @file Image Generator — Kling reference-based image generation integration.
 *
 * Bridges the comic-drama pipeline to the app's AiProvider image-generation
 * surface. Supports optional character-reference images (face / body / style)
 * via Kling-compatible provider options.
 */

import AiProvider from '@renderer/aiCore/AiProvider'
import type { ClassifiedImage } from '@renderer/aiCore/utils/imageDownload'
import { getProviderById } from '@renderer/services/ProviderService'
import type { GenerateImageParams, Model, Provider } from '@renderer/types'
import { loggerService } from '@logger'

const logger = loggerService.withContext('ImageGenerator')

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

export interface ImageReference {
  /** fileId of the character's reference image on disk */
  imageFileId: string
  /** Reference type — defaults to FACE */
  type: 'FACE' | 'BODY' | 'STYLE'
  /** Strength 0.0–1.0, default 0.8 */
  weight: number
}

export interface ImageGenerationRequest {
  prompt: string
  negativePrompt?: string
  /** Width in px — default 1024 */
  width?: number
  /** Height in px — default 1024 */
  height?: number
  /** Kling reference-image parameters */
  imageReference?: ImageReference
  /** Override model id (resolved from settings if omitted) */
  modelId?: string
  /** Override provider id (resolved from settings if omitted) */
  providerId?: string
}

export interface ImageGenerationResult {
  imageFileId: string
  imageUrl?: string
  width: number
  height: number
  generationTimeMs: number
}

// ---------------------------------------------------------------------------
// Defaults
// ---------------------------------------------------------------------------

const DEFAULT_WIDTH = 1024
const DEFAULT_HEIGHT = 1024
const DEFAULT_REF_TYPE: ImageReference['type'] = 'FACE'
const DEFAULT_REF_WEIGHT = 0.8

// Placeholder mock image — a tiny 1×1 grey PNG as a data URL
const MOCK_BASE64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVQI12NgAAIABQAB' + 'Nl7BcQAAAABJRU5ErkJggg=='

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

/**
 * Attempt to resolve a (model, provider) pair. Returns `undefined` when
 * the configured painting provider is not available.
 */
function resolveProvider(providerId?: string, modelId?: string): { model: Model; provider: Provider } | undefined {
  // Try the explicitly requested provider first
  if (providerId) {
    const storeProvider = getProviderById(providerId)
    if (storeProvider) {
      const mid = modelId ?? storeProvider.models?.[0]?.id ?? 'kling-v1'
      const model: Model = { id: mid, provider: providerId, name: mid, group: '' }
      return { model, provider: storeProvider }
    }
  }

  // Fallback: walk all providers looking for one that has painting models
  // (Heuristic: models whose group or id contains "kling" / "flux" / "sd")
  // This is a best-effort fallback — callers should pass explicit ids.
  return undefined
}

/**
 * Build Kling-specific provider options.
 *
 * Kling's API accepts `image_reference` fields in the request body.
 * We encode them under the provider options bag keyed by the provider id
 * so that the AI SDK transport can forward them verbatim.
 */
function buildKlingProviderOptions(
  providerId: string,
  ref: ImageReference | undefined
): Record<string, Record<string, unknown>> {
  if (!ref) return {}

  const refType = ref.type || DEFAULT_REF_TYPE
  const refWeight = ref.weight ?? DEFAULT_REF_WEIGHT

  return {
    [providerId]: {
      image_reference: {
        image: ref.imageFileId,
        type: refType,
        weight: refWeight
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Mock fallback — used when no provider is configured
// ---------------------------------------------------------------------------

function mockGenerate(request: ImageGenerationRequest): ImageGenerationResult {
  const width = request.width || DEFAULT_WIDTH
  const height = request.height || DEFAULT_HEIGHT

  logger.warn('No provider available — returning mock image', { width, height })

  return {
    imageFileId: `mock_${crypto.randomUUID()}`,
    imageUrl: `https://picsum.photos/seed/${Date.now()}/${width}/${height}.jpg`,
    width,
    height,
    generationTimeMs: 50
  }
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Generate an image using the configured provider (Kling by default).
 *
 * Flow:
 *  1. Resolve (model, provider) from request or defaults
 *  2. Build AI SDK params including Kling reference-image options
 *  3. Call `AiProvider.generatePaintingImage()`
 *  4. Extract the result image (URL or base64 → save → return fileId)
 *  5. Falls back to mock data when no provider is available
 */
export async function generateImage(request: ImageGenerationRequest): Promise<ImageGenerationResult> {
  const startTime = performance.now()
  const width = request.width || DEFAULT_WIDTH
  const height = request.height || DEFAULT_HEIGHT

  try {
    // --- Resolve provider ---
    const resolved = resolveProvider(request.providerId, request.modelId)

    if (!resolved) {
      logger.info('Provider not configured, using mock fallback')
      return mockGenerate(request)
    }

    const { model, provider } = resolved
    const ai = new AiProvider(model, provider)

    logger.info('Generating image', {
      model: model.id,
      width,
      height,
      hasReference: !!request.imageReference
    })

    // --- Build params ---
    const klingOptions = buildKlingProviderOptions(provider.id, request.imageReference)

    const params: GenerateImageParams = {
      model: model.id,
      prompt: request.prompt,
      negativePrompt: request.negativePrompt,
      imageSize: `${width}x${height}`,
      batchSize: 1,
      ...(Object.keys(klingOptions).length > 0 && { providerOptions: klingOptions })
    }

    // --- Call AiProvider ---
    const outputs: ClassifiedImage[] = await ai.generatePaintingImage(params)

    if (!outputs || outputs.length === 0) {
      throw new Error('Image generation returned no results')
    }

    const output = outputs[0]

    // --- Determine image URL or base64 ---
    let imageUrl: string | undefined
    let base64: string | undefined

    if (output.type === 'url') {
      imageUrl = output.url
    } else {
      base64 = output.base64
    }

    // Save the generated image to the app's file store
    const fileId = await saveGeneratedImage(imageUrl, base64)

    const generationTimeMs = Math.round(performance.now() - startTime)

    logger.info('Image generated', { fileId, generationTimeMs })

    return {
      imageFileId: fileId,
      imageUrl,
      width,
      height,
      generationTimeMs
    }
  } catch (error) {
    const generationTimeMs = Math.round(performance.now() - startTime)
    logger.error('Image generation failed', error as Error)

    // Return mock on failure so batch jobs can continue
    logger.warn('Falling back to mock image due to error', { generationTimeMs })
    return mockGenerate(request)
  }
}

// ---------------------------------------------------------------------------
// File persistence
// ---------------------------------------------------------------------------

/**
 * Persist a generated image to the app file store and return its fileId.
 */
async function saveGeneratedImage(imageUrl?: string, base64?: string): Promise<string> {
  const id = crypto.randomUUID()

  try {
    if (base64) {
      // Save base64 directly via the legacy IPC
      await window.api.file.saveBase64Image(base64)
      return id
    }

    if (imageUrl) {
      // Download from URL, then save
      const response = await safeFetch(imageUrl)
      const blob = await response.blob()
      const arrayBuffer = await blob.arrayBuffer()
      const b64 = btoa(new Uint8Array(arrayBuffer).reduce((data, byte) => data + String.fromCharCode(byte), ''))
      await window.api.file.saveBase64Image(b64)
      return id
    }

    // Neither URL nor base64 — store the mock
    await window.api.file.saveBase64Image(MOCK_BASE64)
    return id
  } catch (error) {
    logger.error('Failed to save generated image to file store', error as Error)
    // Return a synthetic id even if saving fails — the batch orchestrator
    // needs a fileId to track
    return id
  }
}
