/**
 * @file Social Export — resize and export comic pages for social platforms.
 *
 * Provides platform-specific sizing presets and cover/contain fitting
 * using the browser Canvas API.
 */

import { loggerService } from '@logger'

const logger = loggerService.withContext('SocialExport')

function assertSafePath(filePath: string): void {
  const normalized = filePath.replace(/\\/g, '/')
  if (normalized.includes('..')) throw new Error('Path traversal not allowed')
  if (normalized.startsWith('/etc/') || normalized.startsWith('/System/') || normalized.startsWith('/usr/'))
    throw new Error('System directories not allowed')
}

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

export interface SocialPlatform {
  id: string
  name: string
  width: number
  height: number
  format: 'jpg' | 'png' | 'webp'
  maxFileSizeKB: number
  description: string
}

// ---------------------------------------------------------------------------
// Supported platforms
// ---------------------------------------------------------------------------

const PLATFORMS: SocialPlatform[] = [
  {
    id: 'douyin',
    name: '抖音',
    width: 1080,
    height: 1920,
    format: 'jpg',
    maxFileSizeKB: 4096,
    description: '抖音 9:16 竖版视频封面'
  },
  {
    id: 'tiktok',
    name: 'TikTok',
    width: 1080,
    height: 1920,
    format: 'jpg',
    maxFileSizeKB: 4096,
    description: 'TikTok 9:16 vertical'
  },
  {
    id: 'bilibili',
    name: 'B站',
    width: 1920,
    height: 1080,
    format: 'png',
    maxFileSizeKB: 8192,
    description: 'B站 16:9 横版封面'
  },
  {
    id: 'xiaohongshu',
    name: '小红书',
    width: 1080,
    height: 1440,
    format: 'jpg',
    maxFileSizeKB: 5120,
    description: '小红书 3:4 竖版图文'
  },
  {
    id: 'weibo',
    name: '微博',
    width: 1080,
    height: 1080,
    format: 'jpg',
    maxFileSizeKB: 5120,
    description: '微博 1:1 方形图片'
  },
  {
    id: 'instagram',
    name: 'Instagram',
    width: 1080,
    height: 1350,
    format: 'jpg',
    maxFileSizeKB: 4096,
    description: 'Instagram 4:5 portrait'
  },
  {
    id: 'twitter',
    name: 'X / Twitter',
    width: 1600,
    height: 900,
    format: 'png',
    maxFileSizeKB: 5120,
    description: 'X/Twitter 16:9 landscape'
  }
]

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Get all supported social platforms.
 */
export function getSocialPlatforms(): SocialPlatform[] {
  return PLATFORMS
}

/**
 * Resolve an image source to an HTMLImageElement.
 */
function resolveImage(source: HTMLImageElement | string): Promise<HTMLImageElement> {
  if (source instanceof HTMLImageElement) return Promise.resolve(source)

  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error(`Failed to load image: ${source.slice(0, 100)}`))
    img.src = source
  })
}

/**
 * Resize an image for a specific social platform.
 *
 * @param image   HTMLImageElement or URL string
 * @param platformId  Platform preset id
 * @param options fit mode and quality
 * @returns Blob of the resized image
 */
export async function resizeForPlatform(
  image: HTMLImageElement | string,
  platformId: string,
  options?: { fit?: 'cover' | 'contain'; quality?: number }
): Promise<Blob> {
  const platform = PLATFORMS.find((p) => p.id === platformId)
  if (!platform) {
    throw new Error(`Unknown platform: ${platformId}`)
  }

  const fit = options?.fit ?? 'cover'
  const quality = options?.quality ?? 0.9

  logger.info('Resizing for platform', { platformId, fit, quality })

  const img = await resolveImage(image)

  const canvas = document.createElement('canvas')
  canvas.width = platform.width
  canvas.height = platform.height
  const ctx = canvas.getContext('2d')!

  if (fit === 'cover') {
    drawCover(ctx, img, platform.width, platform.height)
  } else {
    drawContain(ctx, img, platform.width, platform.height)
  }

  const mimeType = `image/${platform.format === 'jpg' ? 'jpeg' : platform.format}`
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => {
        if (b) resolve(b)
        else reject(new Error('Canvas toBlob returned null'))
      },
      mimeType,
      quality
    )
  })

  logger.info('Resize complete', {
    platformId,
    size: `${blob.size} bytes`,
    dimensions: `${platform.width}×${platform.height}`
  })

  return blob
}

/**
 * Batch-export pages to multiple social platforms.
 *
 * @param pages      Array of page images
 * @param platformIds  Platform ids to export for
 * @param outputDir  Directory path to write files (via IPC)
 * @returns Map of platformId → filePath[]
 */
export async function exportForSocialPlatforms(
  pages: Array<{ image: HTMLImageElement | string }>,
  platformIds: string[],
  outputDir: string
): Promise<Map<string, string[]>> {
  const result = new Map<string, string[]>()

  for (const platformId of platformIds) {
    const platform = PLATFORMS.find((p) => p.id === platformId)
    if (!platform) {
      logger.warn('Unknown platform, skipping', { platformId })
      continue
    }

    const filePaths: string[] = []

    for (let i = 0; i < pages.length; i++) {
      try {
        const blob = await resizeForPlatform(pages[i].image, platformId)

        const ext = platform.format
        const fileName = `page_${i + 1}_${platformId}.${ext}`
        const filePath = `${outputDir}/${fileName}`

        assertSafePath(filePath)
        // Write via Electron IPC
        const arrayBuffer = await blob.arrayBuffer()
        await window.api.file.write(filePath, new Uint8Array(arrayBuffer))

        filePaths.push(filePath)
      } catch (err) {
        logger.error(`Failed to export page ${i + 1} for ${platformId}`, err as Error)
      }
    }

    result.set(platformId, filePaths)
    logger.info('Platform export done', { platformId, pageCount: filePaths.length })
  }

  return result
}

// ---------------------------------------------------------------------------
// Internal drawing helpers
// ---------------------------------------------------------------------------

/**
 * Draw an image with "cover" fitting — fills the entire target area,
 * center-cropping overflow.
 */
function drawCover(ctx: CanvasRenderingContext2D, img: HTMLImageElement, targetW: number, targetH: number): void {
  const imgAspect = img.naturalWidth / img.naturalHeight
  const targetAspect = targetW / targetH

  let sx: number, sy: number, sw: number, sh: number

  if (imgAspect > targetAspect) {
    // Image is wider — crop sides
    sh = img.naturalHeight
    sw = sh * targetAspect
    sx = (img.naturalWidth - sw) / 2
    sy = 0
  } else {
    // Image is taller — crop top/bottom
    sw = img.naturalWidth
    sh = sw / targetAspect
    sx = 0
    sy = (img.naturalHeight - sh) / 2
  }

  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH)
}

/**
 * Draw an image with "contain" fitting — fits the entire image inside
 * the target area, filling remaining space with white.
 */
function drawContain(ctx: CanvasRenderingContext2D, img: HTMLImageElement, targetW: number, targetH: number): void {
  // White background for letterboxing
  ctx.fillStyle = '#FFFFFF'
  ctx.fillRect(0, 0, targetW, targetH)

  const imgAspect = img.naturalWidth / img.naturalHeight
  const targetAspect = targetW / targetH

  let dx: number, dy: number, dw: number, dh: number

  if (imgAspect > targetAspect) {
    // Image is wider — fit to width, letterbox top/bottom
    dw = targetW
    dh = targetW / imgAspect
    dx = 0
    dy = (targetH - dh) / 2
  } else {
    // Image is taller — fit to height, letterbox sides
    dh = targetH
    dw = targetH * imgAspect
    dx = (targetW - dw) / 2
    dy = 0
  }

  ctx.drawImage(img, dx, dy, dw, dh)
}
