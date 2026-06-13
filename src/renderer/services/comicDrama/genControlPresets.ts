/**
 * @file Gen Control Presets — fine-grained image-generation parameter presets.
 *
 * Manages built-in and user-defined presets covering sampling, quality,
 * Kling-specific, and hi-res fix parameters. Provides validation and
 * recent-params memory.
 */

import { loggerService } from '@logger'
import type { ImageGenerationRequest } from './imageGenerator'

const logger = loggerService.withContext('GenControlPresets')

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

export type SamplerName = 'euler' | 'euler_a' | 'dpm++_2m' | 'dpm++_sde' | 'dpm++_2m_karras' | 'ddim'

export type SchedulerName = 'automatic' | 'karras' | 'exponential'

export type QualityPreset = 'draft' | 'standard' | 'high' | 'ultra'

export type HiresFixMode = 'disabled' | 'latent_upscaler' | 'esrgan'

export type KlingRefType = 'FACE' | 'STYLE' | 'SUBJECT'

export type FaceRestoreMode = 'disabled' | 'codeformer' | 'gfpgan'

export interface GenControlParams {
  // Basic
  width: number
  height: number
  seed: number
  batchSize: number
  // Sampling
  steps: number
  cfgScale: number
  sampler: SamplerName
  scheduler: SchedulerName
  // Advanced
  clipSkip: number
  denoiseStrength: number
  hiresFix: HiresFixMode
  hiresUpscale: number
  hiresSteps: number
  hiresDenoise: number
  // Kling-specific
  imageReferenceWeight: number
  imageReferenceType: KlingRefType
  creativity: number
  // Quality
  qualityPreset: QualityPreset
  faceRestore: FaceRestoreMode
}

export interface GenControlPreset {
  id: string
  name: string
  description: string
  params: GenControlParams
  builtIn: boolean
}

export interface ValidationResult {
  valid: boolean
  errors: Array<{ field: string; message: string }>
}

// ---------------------------------------------------------------------------
// Defaults
// ---------------------------------------------------------------------------

const DEFAULT_PARAMS: GenControlParams = {
  width: 1024,
  height: 1024,
  seed: -1,
  batchSize: 1,
  steps: 20,
  cfgScale: 7,
  sampler: 'euler_a',
  scheduler: 'automatic',
  clipSkip: 1,
  denoiseStrength: 0.75,
  hiresFix: 'disabled',
  hiresUpscale: 2.0,
  hiresSteps: 15,
  hiresDenoise: 0.5,
  imageReferenceWeight: 0.8,
  imageReferenceType: 'FACE',
  creativity: 0.5,
  qualityPreset: 'standard',
  faceRestore: 'disabled'
}

// ---------------------------------------------------------------------------
// Built-in presets
// ---------------------------------------------------------------------------

const BUILT_IN_PRESETS: GenControlPreset[] = [
  {
    id: 'builtin-draft',
    name: '快速草稿',
    description: 'Low steps, fast generation for prototyping',
    builtIn: true,
    params: {
      ...DEFAULT_PARAMS,
      steps: 12,
      cfgScale: 5,
      width: 512,
      height: 512,
      qualityPreset: 'draft',
      sampler: 'euler'
    }
  },
  {
    id: 'builtin-standard',
    name: '标准质量',
    description: 'Balanced quality and speed for everyday use',
    builtIn: true,
    params: { ...DEFAULT_PARAMS, qualityPreset: 'standard' }
  },
  {
    id: 'builtin-high',
    name: '高质量',
    description: 'High detail with hi-res fix for final output',
    builtIn: true,
    params: {
      ...DEFAULT_PARAMS,
      steps: 30,
      cfgScale: 9,
      hiresFix: 'latent_upscaler',
      hiresSteps: 20,
      qualityPreset: 'high'
    }
  },
  {
    id: 'builtin-realistic',
    name: '写实人像',
    description: 'Optimized for realistic human portraits',
    builtIn: true,
    params: {
      ...DEFAULT_PARAMS,
      steps: 28,
      cfgScale: 8,
      sampler: 'dpm++_2m_karras',
      clipSkip: 1,
      faceRestore: 'codeformer',
      qualityPreset: 'high'
    }
  },
  {
    id: 'builtin-anime',
    name: '动漫风格',
    description: 'Vibrant anime-style with strong colors',
    builtIn: true,
    params: {
      ...DEFAULT_PARAMS,
      steps: 25,
      cfgScale: 7,
      sampler: 'euler_a',
      clipSkip: 2,
      qualityPreset: 'high'
    }
  },
  {
    id: 'builtin-illustration',
    name: '插画',
    description: 'Detailed illustration with soft lighting',
    builtIn: true,
    params: {
      ...DEFAULT_PARAMS,
      steps: 30,
      cfgScale: 8,
      sampler: 'dpm++_sde',
      scheduler: 'karras',
      qualityPreset: 'high'
    }
  },
  {
    id: 'builtin-dark',
    name: '暗黑风格',
    description: 'Dark atmospheric style with high contrast',
    builtIn: true,
    params: {
      ...DEFAULT_PARAMS,
      steps: 28,
      cfgScale: 10,
      sampler: 'dpm++_2m_karras',
      denoiseStrength: 0.8,
      qualityPreset: 'high'
    }
  },
  {
    id: 'builtin-pixel',
    name: '像素风',
    description: 'Retro pixel-art style at low resolution',
    builtIn: true,
    params: {
      ...DEFAULT_PARAMS,
      width: 512,
      height: 512,
      steps: 15,
      cfgScale: 6,
      sampler: 'euler',
      qualityPreset: 'standard'
    }
  },
  {
    id: 'builtin-ink',
    name: '水墨风',
    description: 'Traditional ink-wash painting style',
    builtIn: true,
    params: {
      ...DEFAULT_PARAMS,
      steps: 25,
      cfgScale: 7,
      sampler: 'euler_a',
      scheduler: 'exponential',
      creativity: 0.6,
      qualityPreset: 'high'
    }
  },
  {
    id: 'builtin-oil',
    name: '油画风',
    description: 'Rich oil-painting texture with thick strokes',
    builtIn: true,
    params: {
      ...DEFAULT_PARAMS,
      steps: 35,
      cfgScale: 9,
      sampler: 'dpm++_sde',
      scheduler: 'karras',
      clipSkip: 2,
      qualityPreset: 'ultra'
    }
  }
]

// ---------------------------------------------------------------------------
// Custom preset storage (in-memory; callers can persist via their own store)
// ---------------------------------------------------------------------------

let customPresets: GenControlPreset[] = []
let recentParams: GenControlParams = { ...DEFAULT_PARAMS }

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/** Get a single preset by id (built-in or custom). */
export function getPreset(id: string): GenControlPreset | undefined {
  return BUILT_IN_PRESETS.find((p) => p.id === id) ?? customPresets.find((p) => p.id === id)
}

/** Return all built-in presets. */
export function getBuiltInPresets(): GenControlPreset[] {
  return [...BUILT_IN_PRESETS]
}

/** Save or update a custom preset. */
export function saveCustomPreset(preset: GenControlPreset): void {
  try {
    const idx = customPresets.findIndex((p) => p.id === preset.id)
    if (idx >= 0) {
      customPresets[idx] = preset
    } else {
      customPresets.push(preset)
    }
    logger.info('Custom preset saved', { id: preset.id, name: preset.name })
  } catch (error) {
    logger.error('saveCustomPreset failed', error)
    throw error
  }
}

/** Get the most recently used parameters. */
export function getRecentParams(): GenControlParams {
  return { ...recentParams }
}

/** Internal: update recent params (called by applyPresetToRequest). */
function setRecentParams(params: GenControlParams): void {
  recentParams = { ...params }
}

/**
 * Merge preset params into an ImageGenerationRequest.
 * Extra generation params are packed into a free-form `extraParams` bag
 * so the caller can forward them to the image-generation pipeline.
 */
export function applyPresetToRequest(
  params: GenControlParams,
  request: ImageGenerationRequest
): ImageGenerationRequest & { extraParams: Record<string, unknown> } {
  try {
    setRecentParams(params)

    const merged: ImageGenerationRequest & { extraParams: Record<string, unknown> } = {
      ...request,
      width: params.width,
      height: params.height,
      extraParams: {
        steps: params.steps,
        cfgScale: params.cfgScale,
        sampler: params.sampler,
        scheduler: params.scheduler,
        seed: params.seed,
        batchSize: params.batchSize,
        clipSkip: params.clipSkip,
        denoiseStrength: params.denoiseStrength,
        hiresFix: params.hiresFix,
        hiresUpscale: params.hiresUpscale,
        hiresSteps: params.hiresSteps,
        hiresDenoise: params.hiresDenoise,
        imageReferenceWeight: params.imageReferenceWeight,
        imageReferenceType: params.imageReferenceType,
        creativity: params.creativity,
        qualityPreset: params.qualityPreset,
        faceRestore: params.faceRestore
      }
    }

    // Apply Kling reference params when present
    if (request.imageReference) {
      merged.imageReference = {
        ...request.imageReference,
        weight: params.imageReferenceWeight,
        type: params.imageReferenceType as 'FACE' | 'BODY' | 'STYLE'
      }
    }

    logger.debug('Preset applied to request', { qualityPreset: params.qualityPreset })
    return merged
  } catch (error) {
    logger.error('applyPresetToRequest failed', error)
    throw error
  }
}

/** Validate partial params, returning per-field errors. */
export function validateParams(params: Partial<GenControlParams>): ValidationResult {
  const errors: Array<{ field: string; message: string }> = []

  if (params.width !== undefined && (params.width < 512 || params.width > 2048)) {
    errors.push({ field: 'width', message: 'Width must be between 512 and 2048' })
  }
  if (params.height !== undefined && (params.height < 512 || params.height > 2048)) {
    errors.push({ field: 'height', message: 'Height must be between 512 and 2048' })
  }
  if (params.seed !== undefined && params.seed !== -1 && params.seed < 0) {
    errors.push({ field: 'seed', message: 'Seed must be -1 (random) or a positive integer' })
  }
  if (params.batchSize !== undefined && (params.batchSize < 1 || params.batchSize > 4)) {
    errors.push({ field: 'batchSize', message: 'Batch size must be between 1 and 4' })
  }
  if (params.steps !== undefined && (params.steps < 10 || params.steps > 50)) {
    errors.push({ field: 'steps', message: 'Steps must be between 10 and 50' })
  }
  if (params.cfgScale !== undefined && (params.cfgScale < 1 || params.cfgScale > 30)) {
    errors.push({ field: 'cfgScale', message: 'CFG scale must be between 1 and 30' })
  }
  if (params.clipSkip !== undefined && (params.clipSkip < 1 || params.clipSkip > 12)) {
    errors.push({ field: 'clipSkip', message: 'CLIP skip must be between 1 and 12' })
  }
  if (params.denoiseStrength !== undefined && (params.denoiseStrength < 0.1 || params.denoiseStrength > 1.0)) {
    errors.push({ field: 'denoiseStrength', message: 'Denoise strength must be between 0.1 and 1.0' })
  }
  if (params.hiresUpscale !== undefined && (params.hiresUpscale < 1.5 || params.hiresUpscale > 4.0)) {
    errors.push({ field: 'hiresUpscale', message: 'Hi-res upscale must be between 1.5 and 4.0' })
  }
  if (params.hiresSteps !== undefined && (params.hiresSteps < 10 || params.hiresSteps > 30)) {
    errors.push({ field: 'hiresSteps', message: 'Hi-res steps must be between 10 and 30' })
  }
  if (params.hiresDenoise !== undefined && (params.hiresDenoise < 0.1 || params.hiresDenoise > 0.8)) {
    errors.push({ field: 'hiresDenoise', message: 'Hi-res denoise must be between 0.1 and 0.8' })
  }
  if (
    params.imageReferenceWeight !== undefined &&
    (params.imageReferenceWeight < 0.3 || params.imageReferenceWeight > 1.0)
  ) {
    errors.push({ field: 'imageReferenceWeight', message: 'Image reference weight must be between 0.3 and 1.0' })
  }
  if (params.creativity !== undefined && (params.creativity < 0.3 || params.creativity > 0.9)) {
    errors.push({ field: 'creativity', message: 'Creativity must be between 0.3 and 0.9' })
  }

  const validSamplers: SamplerName[] = ['euler', 'euler_a', 'dpm++_2m', 'dpm++_sde', 'dpm++_2m_karras', 'ddim']
  if (params.sampler !== undefined && !validSamplers.includes(params.sampler)) {
    errors.push({ field: 'sampler', message: `Sampler must be one of: ${validSamplers.join(', ')}` })
  }

  const validSchedulers: SchedulerName[] = ['automatic', 'karras', 'exponential']
  if (params.scheduler !== undefined && !validSchedulers.includes(params.scheduler)) {
    errors.push({ field: 'scheduler', message: `Scheduler must be one of: ${validSchedulers.join(', ')}` })
  }

  return { valid: errors.length === 0, errors }
}
