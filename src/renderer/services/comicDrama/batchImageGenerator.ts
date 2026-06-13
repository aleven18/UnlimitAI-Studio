/**
 * @file Batch Image Generator — orchestrates concurrent panel image generation
 * with retry and progress tracking.
 *
 * Uses a simple semaphore pattern for concurrency control and exponential
 * back-off for retries.
 */

import { loggerService } from '@logger'
import { generateImage, type ImageGenerationRequest, type ImageGenerationResult } from './imageGenerator'

const logger = loggerService.withContext('BatchImageGenerator')

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

export interface BatchPanel {
  panelId: string
  request: ImageGenerationRequest
}

export interface BatchProgress {
  total: number
  completed: number
  failed: number
  /** panelId currently being processed */
  current: string
  /** panelId → result or Error */
  results: Map<string, ImageGenerationResult | Error>
}

export interface BatchJob {
  id: string
  panels: BatchPanel[]
  /** Max parallel requests — default 2 */
  concurrency?: number
  /** Max retries per panel — default 3 */
  maxRetries?: number
  /** Progress callback fired after each panel completes (success or failure) */
  onProgress?: (progress: BatchProgress) => void
}

// ---------------------------------------------------------------------------
// Defaults
// ---------------------------------------------------------------------------

const DEFAULT_CONCURRENCY = 2
const DEFAULT_MAX_RETRIES = 3
const RETRY_BASE_DELAY_MS = 1000

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

/**
 * Exponential back-off delay: 1s → 2s → 4s → …
 */
function retryDelay(attempt: number): number {
  return RETRY_BASE_DELAY_MS * Math.pow(2, attempt)
}

/**
 * Simple semaphore — at most `max` promises run concurrently.
 */
class Semaphore {
  private queue: (() => void)[] = []
  private running = 0

  constructor(private readonly max: number) {}

  async acquire(): Promise<void> {
    if (this.running < this.max) {
      this.running++
      return
    }
    return new Promise<void>((resolve) => {
      this.queue.push(() => {
        this.running++
        resolve()
      })
    })
  }

  release(): void {
    this.running--
    const next = this.queue.shift()
    if (next) next()
  }
}

/**
 * Generate a single panel with retries (exponential back-off).
 */
async function generateWithRetries(panel: BatchPanel, maxRetries: number): Promise<ImageGenerationResult> {
  let lastError: Error | undefined

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await generateImage(panel.request)
    } catch (error) {
      lastError = error as Error
      if (attempt < maxRetries) {
        const delay = retryDelay(attempt)
        logger.warn('Panel generation failed, retrying', {
          panelId: panel.panelId,
          attempt: attempt + 1,
          maxRetries,
          delayMs: delay
        })
        await new Promise((resolve) => setTimeout(resolve, delay))
      }
    }
  }

  throw lastError ?? new Error(`Panel ${panel.panelId} failed after ${maxRetries} retries`)
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Execute a batch image-generation job.
 *
 * @returns Map of panelId → ImageGenerationResult. Panels that exhausted
 *          all retries are stored as `Error` values in the map.
 */
export async function executeBatchJob(job: BatchJob): Promise<Map<string, ImageGenerationResult>> {
  const concurrency = job.concurrency ?? DEFAULT_CONCURRENCY
  const maxRetries = job.maxRetries ?? DEFAULT_MAX_RETRIES

  const results = new Map<string, ImageGenerationResult | Error>()
  const total = job.panels.length
  let completed = 0
  let failed = 0
  let current = ''

  const progress: BatchProgress = {
    total,
    completed,
    failed,
    current: '',
    results
  }

  const semaphore = new Semaphore(concurrency)

  logger.info('Starting batch job', {
    jobId: job.id,
    total,
    concurrency,
    maxRetries
  })

  const emitProgress = () => {
    progress.completed = completed
    progress.failed = failed
    progress.current = current
    job.onProgress?.(progress)
  }

  const tasks = job.panels.map(async (panel) => {
    await semaphore.acquire()
    current = panel.panelId

    try {
      const result = await generateWithRetries(panel, maxRetries)
      results.set(panel.panelId, result)
      completed++
      emitProgress()
    } catch (error) {
      const err = error as Error
      results.set(panel.panelId, err)
      failed++
      logger.error('Panel failed after retries', err, { panelId: panel.panelId })
      emitProgress()
    } finally {
      semaphore.release()
    }
  })

  await Promise.all(tasks)

  const successCount = results.size - failed
  logger.info('Batch job completed', {
    jobId: job.id,
    total,
    succeeded: successCount,
    failed
  })

  // Return only successful results (callers that need the Error entries
  // should use the progress callback's results map instead).
  const successfulResults = new Map<string, ImageGenerationResult>()
  for (const [id, result] of results) {
    if (!(result instanceof Error)) {
      successfulResults.set(id, result)
    }
  }
  return successfulResults
}
