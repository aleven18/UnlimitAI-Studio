/**
 * @file Export Profiles — fine-grained export configuration presets.
 *
 * Manages built-in and user-defined export profiles for image, PDF,
 * EPUB, video, and batch export workflows with validation and
 * output-size estimation.
 */

import { loggerService } from '@logger'

const logger = loggerService.withContext('ExportProfiles')

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

export type ImageFormat = 'png' | 'jpeg' | 'webp'
export type ColorSpace = 'sRGB' | 'AdobeRGB' | 'DisplayP3'
export type PageSize = 'A4' | 'B5' | 'Letter' | 'Custom'
export type Orientation = 'portrait' | 'landscape'
export type VideoCodec = 'h264' | 'h265' | 'vp9' | 'av1'
export type AudioCodec = 'aac' | 'opus'
export type OverwritePolicy = 'skip' | 'overwrite' | 'rename'

export interface ImageExportParams {
  format: ImageFormat
  quality: number // 1–100
  dpi: number // 72–600
  colorSpace: ColorSpace
  embedMetadata: boolean
}

export interface PdfExportParams {
  pageSize: PageSize
  customWidth?: number // mm, only when pageSize=Custom
  customHeight?: number
  orientation: Orientation
  margins: { top: number; right: number; bottom: number; left: number } // mm
  bleed: number // 0–5 mm
  safeZone: number // 3–10 mm
  pageNumbers: { enabled: boolean; position: 'bottom-center' | 'bottom-right' | 'top-center'; font: string }
}

export interface EpubExportParams {
  metadata: {
    title: string
    author: string
    isbn: string
    language: string
    publisher: string
  }
  chapterStructure: 'per_scene' | 'per_act' | 'single'
  coverImage: string // fileId or empty
  tableOfContents: boolean
}

export interface VideoExportParams {
  resolution: '480p' | '720p' | '1080p' | '1440p' | '2160p'
  fps: 24 | 25 | 30 | 60
  codec: VideoCodec
  bitrate: number // 1–50 Mbps
  audioCodec: AudioCodec
  audioBitrate: number // 64–320 kbps
}

export interface BatchExportParams {
  filenamePattern: string // e.g. "{project}_{page}_{date}"
  outputDirectory: string
  overwritePolicy: OverwritePolicy
  parallelJobs: number // 1–4
}

export type ExportFormat = 'image' | 'pdf' | 'epub' | 'video' | 'batch'

export interface ExportProfile {
  id: string
  name: string
  description: string
  format: ExportFormat
  image?: ImageExportParams
  pdf?: PdfExportParams
  epub?: EpubExportParams
  video?: VideoExportParams
  batch?: BatchExportParams
  builtIn: boolean
}

export interface ValidationResult {
  valid: boolean
  errors: Array<{ field: string; message: string }>
}

// ---------------------------------------------------------------------------
// Built-in profiles
// ---------------------------------------------------------------------------

const BUILT_IN_PROFILES: ExportProfile[] = [
  {
    id: 'builtin-web-publish',
    name: 'Web 发布',
    description: 'Optimized for web: 72dpi, sRGB, WebP at 80% quality',
    format: 'image',
    builtIn: true,
    image: {
      format: 'webp',
      quality: 80,
      dpi: 72,
      colorSpace: 'sRGB',
      embedMetadata: false
    },
    batch: {
      filenamePattern: '{project}_{page}',
      outputDirectory: '',
      overwritePolicy: 'rename',
      parallelJobs: 2
    }
  },
  {
    id: 'builtin-print',
    name: '印刷出版',
    description: 'Print-ready: 300dpi, CMYK-compatible, PNG with bleed',
    format: 'pdf',
    builtIn: true,
    image: {
      format: 'png',
      quality: 100,
      dpi: 300,
      colorSpace: 'AdobeRGB',
      embedMetadata: true
    },
    pdf: {
      pageSize: 'A4',
      orientation: 'portrait',
      margins: { top: 5, right: 5, bottom: 5, left: 5 },
      bleed: 3,
      safeZone: 5,
      pageNumbers: { enabled: false, position: 'bottom-center', font: 'sans-serif' }
    }
  },
  {
    id: 'builtin-social-instagram',
    name: '社交媒体 — Instagram',
    description: 'Instagram square: 1080×1080, JPEG 90%',
    format: 'image',
    builtIn: true,
    image: {
      format: 'jpeg',
      quality: 90,
      dpi: 72,
      colorSpace: 'sRGB',
      embedMetadata: false
    }
  },
  {
    id: 'builtin-social-twitter',
    name: '社交媒体 — Twitter/X',
    description: 'Twitter card: 1200×675, WebP 85%',
    format: 'image',
    builtIn: true,
    image: {
      format: 'webp',
      quality: 85,
      dpi: 72,
      colorSpace: 'sRGB',
      embedMetadata: false
    }
  },
  {
    id: 'builtin-social-weibo',
    name: '社交媒体 — 微博',
    description: 'Weibo long image: 1080×auto, JPEG 90%',
    format: 'image',
    builtIn: true,
    image: {
      format: 'jpeg',
      quality: 90,
      dpi: 72,
      colorSpace: 'sRGB',
      embedMetadata: false
    }
  },
  {
    id: 'builtin-ebook',
    name: '电子书',
    description: 'EPUB with A5 pages, table of contents, per-scene chapters',
    format: 'epub',
    builtIn: true,
    pdf: {
      pageSize: 'B5',
      orientation: 'portrait',
      margins: { top: 10, right: 10, bottom: 10, left: 10 },
      bleed: 0,
      safeZone: 5,
      pageNumbers: { enabled: true, position: 'bottom-center', font: 'serif' }
    },
    epub: {
      metadata: { title: '', author: '', isbn: '', language: 'zh', publisher: '' },
      chapterStructure: 'per_scene',
      coverImage: '',
      tableOfContents: true
    }
  },
  {
    id: 'builtin-4k-video',
    name: '4K 视频',
    description: '2160p, H265, 20Mbps with AAC audio',
    format: 'video',
    builtIn: true,
    video: {
      resolution: '2160p',
      fps: 30,
      codec: 'h265',
      bitrate: 20,
      audioCodec: 'aac',
      audioBitrate: 192
    }
  }
]

// ---------------------------------------------------------------------------
// Custom profile storage (in-memory)
// ---------------------------------------------------------------------------

let customProfiles: ExportProfile[] = []

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/** Get a single profile by id. */
export function getExportPreset(id: string): ExportProfile | undefined {
  return BUILT_IN_PROFILES.find((p) => p.id === id) ?? customProfiles.find((p) => p.id === id)
}

/** Return all built-in profiles. */
export function getBuiltInPresets(): ExportProfile[] {
  return [...BUILT_IN_PROFILES]
}

/** Save or update a custom profile. */
export function saveCustomProfile(profile: ExportProfile): void {
  try {
    const idx = customProfiles.findIndex((p) => p.id === profile.id)
    if (idx >= 0) {
      customProfiles[idx] = profile
    } else {
      customProfiles.push(profile)
    }
    logger.info('Custom export profile saved', { id: profile.id, name: profile.name })
  } catch (error) {
    logger.error('saveCustomProfile failed', error)
    throw error
  }
}

/** Validate an export profile, returning per-field errors. */
export function validateProfile(profile: ExportProfile): ValidationResult {
  const errors: Array<{ field: string; message: string }> = []

  if (profile.image) {
    const img = profile.image
    if (img.quality < 1 || img.quality > 100) errors.push({ field: 'image.quality', message: 'Quality must be 1–100' })
    if (img.dpi < 72 || img.dpi > 600) errors.push({ field: 'image.dpi', message: 'DPI must be 72–600' })
  }

  if (profile.pdf) {
    const pdf = profile.pdf
    if (pdf.bleed < 0 || pdf.bleed > 5) errors.push({ field: 'pdf.bleed', message: 'Bleed must be 0–5mm' })
    if (pdf.safeZone < 3 || pdf.safeZone > 10)
      errors.push({ field: 'pdf.safeZone', message: 'Safe zone must be 3–10mm' })
  }

  if (profile.video) {
    const vid = profile.video
    if (vid.bitrate < 1 || vid.bitrate > 50)
      errors.push({ field: 'video.bitrate', message: 'Bitrate must be 1–50 Mbps' })
    if (vid.audioBitrate < 64 || vid.audioBitrate > 320)
      errors.push({ field: 'video.audioBitrate', message: 'Audio bitrate must be 64–320 kbps' })
  }

  if (profile.batch) {
    const b = profile.batch
    if (b.parallelJobs < 1 || b.parallelJobs > 4)
      errors.push({ field: 'batch.parallelJobs', message: 'Parallel jobs must be 1–4' })
    if (!b.filenamePattern) errors.push({ field: 'batch.filenamePattern', message: 'Filename pattern is required' })
  }

  return { valid: errors.length === 0, errors }
}

/**
 * Rough output size estimate for a given profile and page count.
 * Returns bytes and a human-readable format string.
 */
export function estimateOutputSize(profile: ExportProfile, pageCount: number): { bytes: number; format: string } {
  try {
    let bytesPerPage: number
    let formatLabel: string

    switch (profile.format) {
      case 'image': {
        const q = (profile.image?.quality ?? 80) / 100
        const isPng = profile.image?.format === 'png'
        // PNG ~3MB/page at 300dpi, JPEG/WebP ~300KB-1.5MB depending on quality
        bytesPerPage = isPng ? 3 * 1024 * 1024 : Math.round(1.5 * 1024 * 1024 * q)
        formatLabel = profile.image?.format?.toUpperCase() ?? 'IMAGE'
        break
      }
      case 'pdf': {
        // PDF ≈ image size + ~50KB overhead per page
        bytesPerPage = 1.2 * 1024 * 1024 + 50 * 1024
        formatLabel = 'PDF'
        break
      }
      case 'epub': {
        // EPUB ≈ image + XHTML overhead, slightly compressed
        bytesPerPage = 0.9 * 1024 * 1024
        formatLabel = 'EPUB'
        break
      }
      case 'video': {
        const bitrateMbps = profile.video?.bitrate ?? 10
        const durationPerPageSec = 3 // rough estimate
        bytesPerPage = ((bitrateMbps * 1000 * 1000) / 8) * durationPerPageSec
        formatLabel = 'VIDEO'
        break
      }
      default:
        bytesPerPage = 1 * 1024 * 1024
        formatLabel = 'BATCH'
    }

    const totalBytes = Math.round(bytesPerPage * pageCount)
    return { bytes: totalBytes, format: formatLabel }
  } catch (error) {
    logger.error('estimateOutputSize failed', error)
    return { bytes: 0, format: 'UNKNOWN' }
  }
}

/**
 * Render a filename pattern with actual values.
 * Supports tokens: {project}, {page}, {date}, {time}, {index}
 */
export function getFilenamePreview(pattern: string, project: string, page: number): string {
  const now = new Date()
  return pattern
    .replace(/\{project\}/g, project.replace(/[^a-zA-Z0-9_-]/g, '_'))
    .replace(/\{page\}/g, String(page).padStart(3, '0'))
    .replace(/\{date\}/g, now.toISOString().slice(0, 10))
    .replace(/\{time\}/g, now.toTimeString().slice(0, 8).replace(/:/g, ''))
    .replace(/\{index\}/g, String(page))
}
