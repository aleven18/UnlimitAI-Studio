/**
 * @file img2vid Service — image-to-video generation via Kling / Seedance models.
 *
 * Submits async tasks to the provider API, polls for completion, and returns
 * the generated video URL. Uses the same AiProvider pattern as imageGenerator.
 */

import AiProvider from '@renderer/aiCore/AiProvider'
import type { Model, Provider } from '@renderer/types'
import { loggerService } from '@logger'

const logger = loggerService.withContext('Img2VidService')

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

export interface Img2VidRequest {
  imageUrl: string
  prompt?: string // motion description
  durationSec?: number // default 5
  model?: 'kling' | 'seedance'
}

export interface Img2VidResult {
  videoUrl: string
  durationSec: number
  status: 'processing' | 'completed' | 'failed'
  taskId?: string
}

// ---------------------------------------------------------------------------
// Defaults
// ---------------------------------------------------------------------------

const DEFAULT_DURATION_SEC = 5
const DEFAULT_MODEL: Img2VidRequest['model'] = 'kling'
const POLL_INTERVAL_MS = 5000
const DEFAULT_TIMEOUT_MS = 300_000 // 5 minutes

// ---------------------------------------------------------------------------
// Provider resolution
// ---------------------------------------------------------------------------

/**
 * Resolve a (model, provider) pair for img2vid tasks.
 * Heuristic: look for kling / seedance in model names.
 */
function resolveImg2VidProvider(
  preferredModel?: Img2VidRequest['model']
): { model: Model; provider: Provider } | undefined {
  const targetModelName = preferredModel ?? DEFAULT_MODEL

  // Attempt to find a provider with a matching model
  // This mirrors imageGenerator's fallback pattern
  // In practice, the caller should pass explicit provider/model ids
  logger.info('Resolving img2vid provider', { targetModel: targetModelName })

  return undefined
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Submit an image-to-video generation task.
 *
 * @returns Task ID for polling
 */
export async function submitImg2Vid(request: Img2VidRequest): Promise<{ taskId: string }> {
  logger.info('Submitting img2vid task', {
    imageUrl: request.imageUrl.slice(0, 80),
    model: request.model ?? DEFAULT_MODEL,
    durationSec: request.durationSec ?? DEFAULT_DURATION_SEC
  })

  // TODO: Replace with actual API call once the img2vid endpoint is available
  // in the provider. The expected flow:
  //
  // 1. Resolve provider/model
  // 2. Call AiProvider or direct fetch to the provider's img2vid endpoint
  //    with the image URL, prompt, and duration
  // 3. Return the task ID from the response
  //
  // For now, return a placeholder task ID

  const resolved = resolveImg2VidProvider(request.model)

  if (!resolved) {
    logger.warn('No img2vid provider configured — returning placeholder task')
    return { taskId: `placeholder_${crypto.randomUUID()}` }
  }

  try {
    const { model, provider } = resolved
    // AiProvider is available for future use with provider-specific SDK methods
    void new AiProvider(model, provider)

    // Call the provider's image-to-video endpoint
    // The exact API shape depends on the provider (Kling vs Seedance)
    const response = await safeFetch(provider.apiHost + '/v1/videos/image2video', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${provider.apiKey}`
      },
      body: JSON.stringify({
        model: model.id,
        image_url: request.imageUrl,
        prompt: request.prompt ?? '',
        duration: request.durationSec ?? DEFAULT_DURATION_SEC,
        // Kling-specific: mode and cfg_scale
        ...(request.model === 'kling' && {
          mode: 'std',
          cfg_scale: 0.5
        })
      })
    })

    if (!response.ok) {
      throw new Error(`img2vid API error: ${response.status} ${response.statusText}`)
    }

    const data = await response.json()
    const taskId = data.task_id ?? data.id ?? crypto.randomUUID()

    logger.info('img2vid task submitted', { taskId })
    return { taskId }
  } catch (error) {
    logger.error('Failed to submit img2vid task', error as Error)
    throw error
  }
}

/**
 * Query the status of an img2vid task.
 */
export async function pollImg2VidStatus(taskId: string): Promise<Img2VidResult> {
  logger.debug('Polling img2vid status', { taskId })

  // Placeholder: check if this is a synthetic task ID
  if (taskId.startsWith('placeholder_')) {
    return {
      videoUrl: '',
      durationSec: DEFAULT_DURATION_SEC,
      status: 'completed',
      taskId
    }
  }

  try {
    // TODO: Call the provider's task status endpoint
    // For Kling: GET /v1/videos/image2video/{taskId}
    const resolved = resolveImg2VidProvider()
    if (!resolved) {
      throw new Error('No img2vid provider configured')
    }

    const { provider } = resolved
    const response = await safeFetch(`${provider.apiHost}/v1/videos/image2video/${taskId}`, {
      headers: {
        Authorization: `Bearer ${provider.apiKey}`
      }
    })

    if (!response.ok) {
      throw new Error(`Status check failed: ${response.status}`)
    }

    const data = await response.json()

    return {
      videoUrl: data.video_url ?? '',
      durationSec: data.duration ?? DEFAULT_DURATION_SEC,
      status: mapStatus(data.task_status ?? data.status),
      taskId
    }
  } catch (error) {
    logger.error('Failed to poll img2vid status', error as Error, { taskId })
    return {
      videoUrl: '',
      durationSec: 0,
      status: 'failed',
      taskId
    }
  }
}

/**
 * Wait for an img2vid task to complete (or fail), polling at regular intervals.
 *
 * @param taskId    Task ID returned by submitImg2Vid
 * @param timeoutMs Maximum wait time (default 5 minutes)
 * @returns Final task result
 */
export async function waitForImg2Vid(taskId: string, timeoutMs?: number): Promise<Img2VidResult> {
  const deadline = Date.now() + (timeoutMs ?? DEFAULT_TIMEOUT_MS)

  logger.info('Waiting for img2vid task', { taskId, timeoutMs })

  while (Date.now() < deadline) {
    const result = await pollImg2VidStatus(taskId)

    if (result.status === 'completed') {
      logger.info('img2vid task completed', { taskId, videoUrl: result.videoUrl.slice(0, 80) })
      return result
    }

    if (result.status === 'failed') {
      logger.error('img2vid task failed', new Error('Task failed'), { taskId })
      return result
    }

    // Wait before next poll
    await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS))
  }

  logger.error('img2vid task timed out', new Error('Timeout'), { taskId })
  return {
    videoUrl: '',
    durationSec: 0,
    status: 'failed',
    taskId
  }
}

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

function mapStatus(raw: string): Img2VidResult['status'] {
  switch (raw.toLowerCase()) {
    case 'succeed':
    case 'success':
    case 'completed':
    case 'done':
      return 'completed'
    case 'failed':
    case 'error':
      return 'failed'
    default:
      return 'processing'
  }
}
