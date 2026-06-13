/**
 * @file Creator Stats — local-only statistics for tracking generation
 * efficiency, quality, usage frequency, and trend data.
 *
 * All data lives in memory (Phase 1). Swappable to Dexie/IndexedDB later.
 */

import { loggerService } from '@logger'

const logger = loggerService.withContext('CreatorStats')

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

export type GenerationType = 'image' | 'script' | 'page' | 'video' | 'audio'

export type StatMetric = 'images_per_hour' | 'words_per_hour' | 'pages_per_hour' | 'avg_quality' | 'regen_rate'

export interface GenerationRecord {
  id: string
  type: GenerationType
  timestamp: number
  durationMs: number
  quality: number | null // 0-1
  metadata?: Record<string, string>
}

export interface PeriodStats {
  totalImages: number
  totalScriptWords: number
  totalPages: number
  totalVideos: number
  totalAudioClips: number
  avgQuality: number | null
  regenRate: number // 0-1
  imagesPerHour: number
  wordsPerHour: number
  pagesPerHour: number
  totalSessions: number
  totalDurationMs: number
}

export type CreatorStats = {
  period: '7d' | '30d' | 'all'
} & PeriodStats

export interface TrendPoint {
  date: string // YYYY-MM-DD
  value: number
}

export type TrendData = TrendPoint[]

export interface FeatureUsage {
  feature: string
  count: number
  lastUsed: number
}

export type FeatureLeaderboard = FeatureUsage[]

// ---------------------------------------------------------------------------
// Internal store
// ---------------------------------------------------------------------------

const records: GenerationRecord[] = []

// Feature usage counters
const featureCounts = new Map<string, { count: number; lastUsed: number }>()

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Record a generation event.
 */
export function recordGeneration(type: GenerationType, durationMs: number, quality?: number): void {
  const record: GenerationRecord = {
    id: crypto.randomUUID(),
    type,
    timestamp: Date.now(),
    durationMs,
    quality: quality ?? null
  }

  records.push(record)

  // Update feature usage
  const feature = `generate_${type}`
  const existing = featureCounts.get(feature)
  if (existing) {
    existing.count++
    existing.lastUsed = record.timestamp
  } else {
    featureCounts.set(feature, { count: 1, lastUsed: record.timestamp })
  }

  logger.debug('Generation recorded', { type, durationMs, quality })
}

/**
 * Get aggregate stats for a time period.
 */
export function getStats(period: '7d' | '30d' | 'all'): CreatorStats {
  try {
    const now = Date.now()
    const cutoff =
      period === '7d' ? now - 7 * 24 * 60 * 60 * 1000 : period === '30d' ? now - 30 * 24 * 60 * 60 * 1000 : 0

    const filtered = records.filter((r) => r.timestamp >= cutoff)

    const totalImages = filtered.filter((r) => r.type === 'image').length
    const totalScriptWords = estimateWordCount(filtered.filter((r) => r.type === 'script'))
    const totalPages = filtered.filter((r) => r.type === 'page').length
    const totalVideos = filtered.filter((r) => r.type === 'video').length
    const totalAudioClips = filtered.filter((r) => r.type === 'audio').length

    const qualityRecords = filtered.filter((r) => r.quality !== null)
    const avgQuality =
      qualityRecords.length > 0
        ? qualityRecords.reduce((s, r) => s + (r.quality ?? 0), 0) / qualityRecords.length
        : null

    // Regen rate: images with quality < 0.5 / total images
    const lowQualityImages = filtered.filter((r) => r.type === 'image' && r.quality !== null && r.quality < 0.5).length
    const totalQualityImages = filtered.filter((r) => r.type === 'image' && r.quality !== null).length
    const regenRate = totalQualityImages > 0 ? lowQualityImages / totalQualityImages : 0

    const totalDurationMs = filtered.reduce((s, r) => s + r.durationMs, 0)
    const activeHours = Math.max(totalDurationMs / (1000 * 60 * 60), 0.1) // min 0.1h

    // Unique "sessions" — group records within 30-min gaps
    const sessions = countSessions(filtered)

    const stats: CreatorStats = {
      period,
      totalImages,
      totalScriptWords,
      totalPages,
      totalVideos,
      totalAudioClips,
      avgQuality: avgQuality !== null ? Math.round(avgQuality * 100) / 100 : null,
      regenRate: Math.round(regenRate * 100) / 100,
      imagesPerHour: Math.round((totalImages / activeHours) * 10) / 10,
      wordsPerHour: Math.round((totalScriptWords / activeHours) * 10) / 10,
      pagesPerHour: Math.round((totalPages / activeHours) * 10) / 10,
      totalSessions: sessions,
      totalDurationMs
    }

    logger.info('Stats computed', { period, totalRecords: filtered.length })
    return stats
  } catch (error) {
    logger.error('getStats failed', error)
    return {
      period,
      totalImages: 0,
      totalScriptWords: 0,
      totalPages: 0,
      totalVideos: 0,
      totalAudioClips: 0,
      avgQuality: null,
      regenRate: 0,
      imagesPerHour: 0,
      wordsPerHour: 0,
      pagesPerHour: 0,
      totalSessions: 0,
      totalDurationMs: 0
    }
  }
}

/**
 * Get trend data for a specific metric over the last 30 days.
 */
export function getTrend(metric: StatMetric): TrendData {
  const now = Date.now()
  const thirtyDaysAgo = now - 30 * 24 * 60 * 60 * 1000
  const filtered = records.filter((r) => r.timestamp >= thirtyDaysAgo)

  // Group by day
  const dayMap = new Map<string, GenerationRecord[]>()
  for (const record of filtered) {
    const day = new Date(record.timestamp).toISOString().slice(0, 10)
    const existing = dayMap.get(day) ?? []
    existing.push(record)
    dayMap.set(day, existing)
  }

  const trend: TrendData = []

  // Fill all 30 days
  for (let i = 29; i >= 0; i--) {
    const date = new Date(now - i * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
    const dayRecords = dayMap.get(date) ?? []

    let value = 0
    switch (metric) {
      case 'images_per_hour': {
        const images = dayRecords.filter((r) => r.type === 'image').length
        const hours = Math.max(dayRecords.reduce((s, r) => s + r.durationMs, 0) / 3_600_000, 0.1)
        value = Math.round((images / hours) * 10) / 10
        break
      }
      case 'words_per_hour': {
        const words = estimateWordCount(dayRecords.filter((r) => r.type === 'script'))
        const hours = Math.max(dayRecords.reduce((s, r) => s + r.durationMs, 0) / 3_600_000, 0.1)
        value = Math.round((words / hours) * 10) / 10
        break
      }
      case 'pages_per_hour': {
        const pages = dayRecords.filter((r) => r.type === 'page').length
        const hours = Math.max(dayRecords.reduce((s, r) => s + r.durationMs, 0) / 3_600_000, 0.1)
        value = Math.round((pages / hours) * 10) / 10
        break
      }
      case 'avg_quality': {
        const qualityRecs = dayRecords.filter((r) => r.quality !== null)
        value =
          qualityRecs.length > 0
            ? Math.round((qualityRecs.reduce((s, r) => s + (r.quality ?? 0), 0) / qualityRecs.length) * 100) / 100
            : 0
        break
      }
      case 'regen_rate': {
        const lowQ = dayRecords.filter((r) => r.type === 'image' && r.quality !== null && r.quality < 0.5).length
        const totalQ = dayRecords.filter((r) => r.type === 'image' && r.quality !== null).length
        value = totalQ > 0 ? Math.round((lowQ / totalQ) * 100) / 100 : 0
        break
      }
    }

    trend.push({ date, value })
  }

  logger.info('Trend computed', { metric, points: trend.length })
  return trend
}

/**
 * Get feature usage leaderboard sorted by usage count.
 */
export function getLeaderboard(): FeatureLeaderboard {
  const entries = Array.from(featureCounts.entries())
    .map(([feature, data]) => ({
      feature,
      count: data.count,
      lastUsed: data.lastUsed
    }))
    .sort((a, b) => b.count - a.count)

  logger.info('Leaderboard generated', { featureCount: entries.length })
  return entries
}

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

function estimateWordCount(scriptRecords: GenerationRecord[]): number {
  // Heuristic: average script generation produces ~500 words per record
  return scriptRecords.length * 500
}

function countSessions(filteredRecords: GenerationRecord[]): number {
  if (filteredRecords.length === 0) return 0

  const sorted = [...filteredRecords].sort((a, b) => a.timestamp - b.timestamp)
  let sessions = 1
  const SESSION_GAP_MS = 30 * 60 * 1000 // 30 minutes

  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i].timestamp - sorted[i - 1].timestamp > SESSION_GAP_MS) {
      sessions++
    }
  }

  return sessions
}
