/**
 * @file Version Compare — project version snapshot comparison (Git-like diff).
 *
 * Manages version snapshots, text/image/structure diffs, change-impact
 * assessment, and rollback support.
 */

import { loggerService } from '@logger'

const logger = loggerService.withContext('VersionCompare')

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

export type VersionTag = 'draft' | 'review' | 'published' | 'archived'

export interface VersionSnapshot {
  id: string
  projectId: string
  timestamp: number
  description: string
  tag: VersionTag
  /** JSON-serialised project state at snapshot time */
  data: Record<string, unknown>
}

export type DiffOp = 'added' | 'removed' | 'modified' | 'unchanged'

export interface TextDiff {
  lineNumber: number
  op: DiffOp
  oldText?: string
  newText?: string
}

export interface ImageDiff {
  /** 0-1 ratio of changed pixels */
  changeRatio: number
  /** Bounding boxes of changed regions [{x, y, w, h}] */
  regions: { x: number; y: number; w: number; h: number }[]
}

export interface VersionDiff {
  textDiffs: TextDiff[]
  imageDiff: ImageDiff
  structuralChanges: string[]
  /** counts: { added, removed, modified } */
  stats: { added: number; removed: number; modified: number }
}

// ---------------------------------------------------------------------------
// In-memory snapshot store (max 50 per project)
// ---------------------------------------------------------------------------

const store = new Map<string, VersionSnapshot[]>()
const MAX_PER_PROJECT = 50

function getOrCreateList(projectId: string): VersionSnapshot[] {
  let list = store.get(projectId)
  if (!list) {
    list = []
    store.set(projectId, list)
  }
  return list
}

// ---------------------------------------------------------------------------
// Snapshot CRUD
// ---------------------------------------------------------------------------

export function createSnapshot(projectId: string, description?: string): VersionSnapshot {
  const list = getOrCreateList(projectId)
  const snap: VersionSnapshot = {
    id: `v-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    projectId,
    timestamp: Date.now(),
    description: description ?? `Snapshot #${list.length + 1}`,
    tag: 'draft',
    data: {} // caller should populate before persisting
  }

  list.push(snap)

  // Trim oldest beyond limit
  while (list.length > MAX_PER_PROJECT) {
    list.shift()
  }

  logger.info('Created snapshot', { id: snap.id, project: projectId })
  return snap
}

export function getSnapshots(projectId: string): VersionSnapshot[] {
  return store.get(projectId)?.slice() ?? []
}

export function tagVersion(versionId: string, tag: VersionTag): void {
  for (const list of store.values()) {
    const found = list.find((v) => v.id === versionId)
    if (found) {
      found.tag = tag
      logger.info('Tagged version', { id: versionId, tag })
      return
    }
  }
  logger.warn('Version not found for tagging', { id: versionId })
}

export function rollbackToVersion(projectId: string, versionId: string): void {
  const list = store.get(projectId)
  if (!list) {
    logger.warn('No snapshots for project', { projectId })
    return
  }
  const idx = list.findIndex((v) => v.id === versionId)
  if (idx < 0) {
    logger.warn('Version not found', { versionId })
    return
  }
  // Remove all snapshots after the target
  list.splice(idx + 1)
  logger.info('Rolled back to version', { versionId })
}

// ---------------------------------------------------------------------------
// Text diff (LCS-based line diff)
// ---------------------------------------------------------------------------

export function diffText(oldText: string, newText: string): TextDiff[] {
  const oldLines = oldText.split('\n')
  const newLines = newText.split('\n')
  const result: TextDiff[] = []

  // Build LCS table
  const m = oldLines.length
  const n = newLines.length
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0))

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      dp[i][j] = oldLines[i - 1] === newLines[j - 1] ? dp[i - 1][j - 1] + 1 : Math.max(dp[i - 1][j], dp[i][j - 1])
    }
  }

  // Backtrack
  const diffs: { op: DiffOp; oldIdx?: number; newIdx?: number }[] = []
  let i = m
  let j = n
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && oldLines[i - 1] === newLines[j - 1]) {
      diffs.push({ op: 'unchanged', oldIdx: i - 1, newIdx: j - 1 })
      i--
      j--
    } else if (j > 0 && (i === 0 || dp[i][j - 1] >= dp[i - 1][j])) {
      diffs.push({ op: 'added', newIdx: j - 1 })
      j--
    } else {
      diffs.push({ op: 'removed', oldIdx: i - 1 })
      i--
    }
  }

  diffs.reverse()

  for (const d of diffs) {
    if (d.op === 'unchanged') {
      result.push({
        lineNumber: (d.newIdx ?? 0) + 1,
        op: 'unchanged',
        oldText: oldLines[d.oldIdx!],
        newText: newLines[d.newIdx!]
      })
    } else if (d.op === 'added') {
      result.push({ lineNumber: (d.newIdx ?? 0) + 1, op: 'added', newText: newLines[d.newIdx!] })
    } else {
      result.push({ lineNumber: (d.oldIdx ?? 0) + 1, op: 'removed', oldText: oldLines[d.oldIdx!] })
    }
  }

  return result
}

// ---------------------------------------------------------------------------
// Image diff (pixel-level)
// ---------------------------------------------------------------------------

export function diffImageData(oldData: ImageData, newData: ImageData): ImageDiff {
  const ow = oldData.width
  const oh = oldData.height
  const nw = newData.width
  const nh = newData.height

  // If dimensions differ significantly, treat entire image as changed
  if (ow !== nw || oh !== nh) {
    return { changeRatio: 1, regions: [{ x: 0, y: 0, w: Math.max(ow, nw), h: Math.max(oh, nh) }] }
  }

  const od = oldData.data
  const nd = newData.data
  let changedPixels = 0
  const blockSize = 16
  const blocksW = Math.ceil(ow / blockSize)
  const changedBlocks = new Set<number>()

  for (let y = 0; y < oh; y++) {
    for (let x = 0; x < ow; x++) {
      const idx = (y * ow + x) * 4
      const diff =
        Math.abs(od[idx] - nd[idx]) + Math.abs(od[idx + 1] - nd[idx + 1]) + Math.abs(od[idx + 2] - nd[idx + 2])
      if (diff > 30) {
        changedPixels++
        const bx = Math.floor(x / blockSize)
        const by = Math.floor(y / blockSize)
        changedBlocks.add(by * blocksW + bx)
      }
    }
  }

  const totalPixels = ow * oh
  const changeRatio = totalPixels > 0 ? changedPixels / totalPixels : 0

  const regions: ImageDiff['regions'] = []
  for (const b of changedBlocks) {
    const bx = b % blocksW
    const by = Math.floor(b / blocksW)
    regions.push({ x: bx * blockSize, y: by * blockSize, w: blockSize, h: blockSize })
  }

  // Merge adjacent regions (simple pass)
  const merged = mergeRegions(regions)

  return { changeRatio, regions: merged }
}

/** Merge overlapping/adjacent rectangles into bounding rects */
function mergeRegions(regions: ImageDiff['regions']): ImageDiff['regions'] {
  if (regions.length <= 1) return regions
  // Simple bounding-box merge: group all into one rect if they overlap significantly
  const merged = new Map<string, { x: number; y: number; w: number; h: number }>()
  for (const r of regions) {
    const key = `${Math.floor(r.x / 64)},${Math.floor(r.y / 64)}`
    const existing = merged.get(key)
    if (existing) {
      const x2 = Math.min(existing.x, r.x)
      const y2 = Math.min(existing.y, r.y)
      const xMax = Math.max(existing.x + existing.w, r.x + r.w)
      const yMax = Math.max(existing.y + existing.h, r.y + r.h)
      existing.x = x2
      existing.y = y2
      existing.w = xMax - x2
      existing.h = yMax - y2
    } else {
      merged.set(key, { ...r })
    }
  }
  return [...merged.values()]
}

// ---------------------------------------------------------------------------
// Full version comparison
// ---------------------------------------------------------------------------

export function compareVersions(v1: VersionSnapshot, v2: VersionSnapshot): VersionDiff {
  try {
    const textDiffs: TextDiff[] = []

    // Compare data keys
    const allKeys = new Set([...Object.keys(v1.data), ...Object.keys(v2.data)])
    const structuralChanges: string[] = []
    let added = 0
    let removed = 0
    let modified = 0

    for (const key of allKeys) {
      const inV1 = key in v1.data
      const inV2 = key in v2.data
      if (!inV1 && inV2) {
        structuralChanges.push(`Added: ${key}`)
        added++
      } else if (inV1 && !inV2) {
        structuralChanges.push(`Removed: ${key}`)
        removed++
      } else {
        const val1 = JSON.stringify(v1.data[key])
        const val2 = JSON.stringify(v2.data[key])
        if (val1 !== val2) {
          structuralChanges.push(`Modified: ${key}`)
          modified++
          // If values are strings, run text diff
          if (typeof v1.data[key] === 'string' && typeof v2.data[key] === 'string') {
            textDiffs.push(...diffText(v1.data[key], v2.data[key]))
          }
        }
      }
    }

    return {
      textDiffs,
      imageDiff: { changeRatio: 0, regions: [] }, // caller provides actual ImageData separately
      structuralChanges,
      stats: { added, removed, modified }
    }
  } catch (error) {
    logger.error('compareVersions failed', error)
    return {
      textDiffs: [],
      imageDiff: { changeRatio: 0, regions: [] },
      structuralChanges: [],
      stats: { added: 0, removed: 0, modified: 0 }
    }
  }
}

// ---------------------------------------------------------------------------
// Change impact assessment
// ---------------------------------------------------------------------------

export function getChangeImpact(diff: VersionDiff): 'low' | 'medium' | 'high' {
  const total = diff.stats.added + diff.stats.removed + diff.stats.modified
  if (total === 0) return 'low'
  if (total <= 3 && diff.stats.removed === 0) return 'low'
  if (total <= 8) return 'medium'
  return 'high'
}
