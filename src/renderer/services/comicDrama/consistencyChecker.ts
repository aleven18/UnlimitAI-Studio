/**
 * @file Consistency Checker — compares generated images against a reference
 * image using perceptual hashing and colour histogram similarity.
 *
 * All computation is pure frontend (Canvas API) — no external deps needed.
 */

import { loggerService } from '@logger'

const logger = loggerService.withContext('ConsistencyChecker')

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

export interface ConsistencyReport {
  panelId: string
  /** 0–1, higher = more consistent with reference */
  score: number
  details: {
    perceptualHashSimilarity?: number
    colorHistogramSimilarity?: number
    faceRegionSimilarity?: number
  }
  /** `score >= threshold` */
  passed: boolean
}

// ---------------------------------------------------------------------------
// Defaults
// ---------------------------------------------------------------------------

const DEFAULT_THRESHOLD = 0.7
const PHASH_WEIGHT = 0.6
const COLOR_WEIGHT = 0.4

// ---------------------------------------------------------------------------
// Image loading
// ---------------------------------------------------------------------------

/**
 * Load an image file by its fileId into an HTMLImageElement.
 * Returns `undefined` if loading fails.
 */
async function loadImageByFileId(fileId: string): Promise<HTMLImageElement | undefined> {
  try {
    // Resolve the file URL from the app's file store
    const filesPath =
      typeof window !== 'undefined' && '__FILES_PATH__' in window
        ? (window as unknown as Record<'__FILES_PATH__', string>).__FILES_PATH__
        : ''
    const url = filesPath ? `file://${filesPath}/${fileId}` : ''

    // If we don't have a real path, try to read via the file API
    if (!url) {
      logger.debug('Cannot resolve file path for image, skipping', { fileId })
      return undefined
    }

    return await loadImageFromUrl(url)
  } catch (error) {
    logger.warn('Failed to load image', { fileId, error: (error as Error).message })
    return undefined
  }
}

/**
 * Load an image from a URL into an HTMLImageElement.
 */
function loadImageFromUrl(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error(`Failed to load image: ${url}`))
    img.src = url
  })
}

// ---------------------------------------------------------------------------
// Canvas helpers
// ---------------------------------------------------------------------------

/**
 * Draw an image onto an offscreen canvas at the given dimensions.
 */
function drawToCanvas(img: HTMLImageElement, w: number, h: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  ctx.drawImage(img, 0, 0, w, h)
  return canvas
}

/**
 * Get the grayscale pixel data of an image resized to w×h.
 */
function getGrayscaleData(img: HTMLImageElement, w: number, h: number): Float64Array {
  const canvas = drawToCanvas(img, w, h)
  const ctx = canvas.getContext('2d')!
  const imageData = ctx.getImageData(0, 0, w, h)
  const data = imageData.data
  const gray = new Float64Array(w * h)

  for (let i = 0; i < w * h; i++) {
    const offset = i * 4
    // Luminance formula
    gray[i] = 0.299 * data[offset] + 0.587 * data[offset + 1] + 0.114 * data[offset + 2]
  }

  return gray
}

// ---------------------------------------------------------------------------
// Perceptual Hash (pHash) — simplified DCT-based
// ---------------------------------------------------------------------------

/**
 * Compute a simplified perceptual hash by:
 *  1. Resizing to 32×32 grayscale
 *  2. Applying a basic DCT
 *  3. Taking the top-left 8×8 block
 *  4. Hashing based on the median value
 *
 * Returns a 64-bit hash as a Uint8Array (8 bytes).
 */
function computePHash(img: HTMLImageElement): Uint8Array {
  const size = 32
  const gray = getGrayscaleData(img, size, size)

  // Apply 1-D DCT along rows, then columns → simplified 2-D DCT
  const dct = dct2d(gray, size, size)

  // Take the top-left 8×8 block (low-frequency components)
  const block = new Float64Array(64)
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      block[y * 8 + x] = dct[y * size + x]
    }
  }

  // Compute median (exclude DC component at [0])
  const sorted = Array.from(block.slice(1)).sort((a, b) => a - b)
  const median = sorted[31] // median of 63 values

  // Generate hash: 1 if value > median, else 0
  const hash = new Uint8Array(8)
  for (let i = 0; i < 64; i++) {
    const byteIdx = Math.floor(i / 8)
    const bitIdx = 7 - (i % 8)
    if (block[i] > median) {
      hash[byteIdx] |= 1 << bitIdx
    }
  }

  return hash
}

/**
 * Simplified 2-D DCT on a flat Float64Array of size `width × height`.
 */
function dct2d(data: Float64Array, width: number, height: number): Float64Array {
  const result = new Float64Array(width * height)

  // Row-wise 1-D DCT
  const temp = new Float64Array(width)
  for (let y = 0; y < height; y++) {
    const rowOffset = y * width
    for (let x = 0; x < width; x++) temp[x] = data[rowOffset + x]
    const dctRow = dct1d(temp)
    for (let x = 0; x < width; x++) result[rowOffset + x] = dctRow[x]
  }

  // Column-wise 1-D DCT
  const col = new Float64Array(height)
  for (let x = 0; x < width; x++) {
    for (let y = 0; y < height; y++) col[y] = result[y * width + x]
    const dctCol = dct1d(col)
    for (let y = 0; y < height; y++) result[y * width + x] = dctCol[y]
  }

  return result
}

/**
 * 1-D DCT-II on an array of length N.
 */
function dct1d(input: Float64Array): Float64Array {
  const N = input.length
  const output = new Float64Array(N)

  for (let k = 0; k < N; k++) {
    let sum = 0
    for (let n = 0; n < N; n++) {
      sum += input[n] * Math.cos((Math.PI * (2 * n + 1) * k) / (2 * N))
    }
    const ck = k === 0 ? Math.sqrt(1 / N) : Math.sqrt(2 / N)
    output[k] = sum * ck
  }

  return output
}

/**
 * Hamming distance between two perceptual hashes.
 */
function hammingDistance(a: Uint8Array, b: Uint8Array): number {
  let distance = 0
  for (let i = 0; i < a.length; i++) {
    let xor = a[i] ^ b[i]
    while (xor) {
      distance += xor & 1
      xor >>= 1
    }
  }
  return distance
}

/**
 * Similarity based on pHash: 1 − (hamming / maxBits).
 */
function pHashSimilarity(ref: Uint8Array, target: Uint8Array): number {
  const maxBits = ref.length * 8
  const dist = hammingDistance(ref, target)
  return 1 - dist / maxBits
}

// ---------------------------------------------------------------------------
// Colour histogram similarity
// ---------------------------------------------------------------------------

/**
 * Compute a colour histogram from an image.
 * 256 bins per channel (R, G, B), normalised.
 */
function computeColorHistogram(img: HTMLImageElement): Float64Array {
  const canvas = drawToCanvas(img, img.naturalWidth || img.width, img.naturalHeight || img.height)
  const ctx = canvas.getContext('2d')!
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
  const data = imageData.data
  const totalPixels = canvas.width * canvas.height

  // 256 bins for each of R, G, B → 768 total bins
  const hist = new Float64Array(768)

  for (let i = 0; i < data.length; i += 4) {
    hist[data[i]] += 1 // R
    hist[256 + data[i + 1]] += 1 // G
    hist[512 + data[i + 2]] += 1 // B
  }

  // Normalise
  if (totalPixels > 0) {
    for (let i = 0; i < 768; i++) {
      hist[i] /= totalPixels
    }
  }

  return hist
}

/**
 * Cosine similarity between two histograms.
 */
function cosineSimilarity(a: Float64Array, b: Float64Array): number {
  let dot = 0
  let magA = 0
  let magB = 0

  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i]
    magA += a[i] * a[i]
    magB += b[i] * b[i]
  }

  const denom = Math.sqrt(magA) * Math.sqrt(magB)
  return denom === 0 ? 0 : dot / denom
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Check visual consistency of generated images against a reference image.
 *
 * Computes a combined similarity score from:
 *  - Perceptual hash similarity (60% weight)
 *  - Colour histogram similarity (40% weight)
 *
 * @param referenceImageId  fileId of the character reference image
 * @param generatedImageIds fileIds of the generated panel images (panelIds
 *                          are derived from array index or passed separately)
 * @param options.threshold Minimum score to pass (default 0.7)
 * @returns Array of consistency reports, one per generated image
 */
export async function checkConsistency(
  referenceImageId: string,
  generatedImageIds: string[],
  options?: { threshold?: number }
): Promise<ConsistencyReport[]> {
  const threshold = options?.threshold ?? DEFAULT_THRESHOLD

  logger.info('Checking consistency', {
    referenceImageId,
    panelCount: generatedImageIds.length,
    threshold
  })

  // Load reference image
  const refImg = await loadImageByFileId(referenceImageId)

  if (!refImg) {
    logger.warn('Could not load reference image — returning neutral scores')
    return generatedImageIds.map((id) => ({
      panelId: id,
      score: 0,
      details: {},
      passed: false
    }))
  }

  // Pre-compute reference features
  const refHash = computePHash(refImg)
  const refHist = computeColorHistogram(refImg)

  const reports: ConsistencyReport[] = []

  for (const imageId of generatedImageIds) {
    try {
      const genImg = await loadImageByFileId(imageId)

      if (!genImg) {
        reports.push({
          panelId: imageId,
          score: 0,
          details: {},
          passed: false
        })
        continue
      }

      // Perceptual hash similarity
      const genHash = computePHash(genImg)
      const phashSim = pHashSimilarity(refHash, genHash)

      // Colour histogram similarity
      const genHist = computeColorHistogram(genImg)
      const colorSim = cosineSimilarity(refHist, genHist)

      // Combined score
      const score = PHASH_WEIGHT * phashSim + COLOR_WEIGHT * colorSim

      reports.push({
        panelId: imageId,
        score,
        details: {
          perceptualHashSimilarity: phashSim,
          colorHistogramSimilarity: colorSim
        },
        passed: score >= threshold
      })
    } catch (error) {
      logger.error('Consistency check failed for panel', error as Error, { imageId })
      reports.push({
        panelId: imageId,
        score: 0,
        details: {},
        passed: false
      })
    }
  }

  const passed = reports.filter((r) => r.passed).length
  logger.info('Consistency check complete', {
    total: reports.length,
    passed,
    failed: reports.length - passed
  })

  return reports
}
