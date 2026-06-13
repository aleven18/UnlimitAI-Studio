/**
 * @file Panel Transform — precise geometric transforms for storyboard panels.
 *
 * Handles position, size, rotation, opacity, shadows, crops, z-index,
 * blend modes, grid snapping, overlap detection, and auto-layout.
 */

import { loggerService } from '@logger'

const logger = loggerService.withContext('PanelTransform')

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

export interface Size {
  width: number
  height: number
}

export interface PanelTransform {
  position: { x: number; y: number }
  size: { width: number; height: number }
  rotation: number // degrees, -180 ~ 180
  scale: number // 0.1 ~ 5.0
  opacity: number // 0 ~ 1
  borderRadius: number // 0 ~ 50 (percentage)
  borderWidth: number // 0 ~ 10 (px)
  borderColor: string
  shadow: { x: number; y: number; blur: number; spread: number; color: string }
  crop: { top: number; right: number; bottom: number; left: number }
  zIndex: number // 0 ~ 100
  blendMode: 'normal' | 'multiply' | 'screen' | 'overlay' | 'soft-light'
}

export interface PanelData {
  id: string
  transform: PanelTransform
}

const DEFAULT_TRANSFORM: PanelTransform = {
  position: { x: 0, y: 0 },
  size: { width: 512, height: 512 },
  rotation: 0,
  scale: 1.0,
  opacity: 1,
  borderRadius: 0,
  borderWidth: 0,
  borderColor: '#000000',
  shadow: { x: 0, y: 0, blur: 0, spread: 0, color: 'rgba(0,0,0,0)' },
  crop: { top: 0, right: 0, bottom: 0, left: 0 },
  zIndex: 0,
  blendMode: 'normal'
}

// ---------------------------------------------------------------------------
// Transform application
// ---------------------------------------------------------------------------

/** Apply a transform to a panel, returning a new PanelData. */
export function applyTransform(panel: PanelData, transform: Partial<PanelTransform>): PanelData {
  return {
    ...panel,
    transform: { ...panel.transform, ...transform }
  }
}

// ---------------------------------------------------------------------------
// Grid snapping
// ---------------------------------------------------------------------------

const SUPPORTED_GRIDS = [8, 16, 32]

/** Snap a numeric value to the nearest grid point. */
export function snapToGrid(value: number, gridSize: number): number {
  const safeGrid = SUPPORTED_GRIDS.includes(gridSize) ? gridSize : 8
  return Math.round(value / safeGrid) * safeGrid
}

/**
 * Snap a panel's position to the nearest edges of a container.
 * Snaps when within `threshold` pixels of an edge or center line.
 */
export function snapToEdge(panel: PanelData, container: Size, threshold: number): PanelData {
  const { x, y } = panel.transform.position
  const { width: pw, height: ph } = panel.transform.size
  const cx = container.width
  const cy = container.height

  let newX = x
  let newY = y

  // Snap to left/right edges and center-x
  if (Math.abs(x) < threshold) newX = 0
  else if (Math.abs(x + pw - cx) < threshold) newX = cx - pw
  else if (Math.abs(x + pw / 2 - cx / 2) < threshold) newX = (cx - pw) / 2

  // Snap to top/bottom edges and center-y
  if (Math.abs(y) < threshold) newY = 0
  else if (Math.abs(y + ph - cy) < threshold) newY = cy - ph
  else if (Math.abs(y + ph / 2 - cy / 2) < threshold) newY = (cy - ph) / 2

  if (newX !== x || newY !== y) {
    return {
      ...panel,
      transform: { ...panel.transform, position: { x: newX, y: newY } }
    }
  }

  return panel
}

// ---------------------------------------------------------------------------
// Overlap detection
// ---------------------------------------------------------------------------

/** Get the axis-aligned bounding box of a panel (ignoring rotation for perf). */
function getBounds(panel: PanelData): { left: number; top: number; right: number; bottom: number } {
  const { x, y } = panel.transform.position
  const { width: w, height: h } = panel.transform.size
  return { left: x, top: y, right: x + w, bottom: y + h }
}

/** Check if two panels overlap (AABB). */
export function checkOverlap(a: PanelData, b: PanelData): boolean {
  const ba = getBounds(a)
  const bb = getBounds(b)
  return ba.left < bb.right && ba.right > bb.left && ba.top < bb.bottom && ba.bottom > bb.top
}

/**
 * Resolve all overlaps in a panel set by nudging overlapping panels
 * downward until no overlaps remain.
 */
export function resolveOverlaps(panels: PanelData[]): PanelData[] {
  const resolved = panels.map((p) => ({ ...p, transform: { ...p.transform, position: { ...p.transform.position } } }))
  const GAP = 8

  // Simple iterative nudge: sort by zIndex, push down if overlapping
  resolved.sort((a, b) => a.transform.zIndex - b.transform.zIndex)

  for (let i = 0; i < resolved.length; i++) {
    for (let j = i + 1; j < resolved.length; j++) {
      if (checkOverlap(resolved[i], resolved[j])) {
        const bottomOfI = resolved[i].transform.position.y + resolved[i].transform.size.height
        resolved[j].transform.position.y = bottomOfI + GAP
      }
    }
  }

  logger.debug('Overlaps resolved', { panelCount: panels.length })
  return resolved
}

// ---------------------------------------------------------------------------
// Auto-layout strategies
// ---------------------------------------------------------------------------

/**
 * Automatically arrange panels within a container.
 *
 * Strategies:
 * - `grid`: equal-sized grid cells
 * - `masonry`: variable-height columns (Pinterest-like)
 * - `freeform`: no-op, keep current positions
 */
export function autoLayout(
  panels: PanelData[],
  container: Size,
  strategy: 'grid' | 'masonry' | 'freeform'
): PanelData[] {
  try {
    if (panels.length === 0) return []
    if (strategy === 'freeform') return panels.map((p) => ({ ...p }))

    const GUTTER = 8

    if (strategy === 'grid') {
      return layoutGrid(panels, container, GUTTER)
    }

    // masonry
    return layoutMasonry(panels, container, GUTTER)
  } catch (error) {
    logger.error('autoLayout failed', error)
    return panels.map((p) => ({ ...p }))
  }
}

function layoutGrid(panels: PanelData[], container: Size, gutter: number): PanelData[] {
  const count = panels.length
  const cols = Math.ceil(Math.sqrt(count))
  const rows = Math.ceil(count / cols)

  const cellW = (container.width - gutter * (cols + 1)) / cols
  const cellH = (container.height - gutter * (rows + 1)) / rows

  return panels.map((panel, i) => {
    const col = i % cols
    const row = Math.floor(i / cols)
    return {
      ...panel,
      transform: {
        ...DEFAULT_TRANSFORM,
        ...panel.transform,
        position: {
          x: gutter + col * (cellW + gutter),
          y: gutter + row * (cellH + gutter)
        },
        size: { width: cellW, height: cellH }
      }
    }
  })
}

function layoutMasonry(panels: PanelData[], container: Size, gutter: number): PanelData[] {
  const cols = Math.max(2, Math.ceil(Math.sqrt(panels.length * 0.8)))
  const colWidth = (container.width - gutter * (cols + 1)) / cols
  const colHeights = new Array(cols).fill(gutter)

  return panels.map((panel) => {
    // Find the shortest column
    const shortestCol = colHeights.indexOf(Math.min(...colHeights))
    const x = gutter + shortestCol * (colWidth + gutter)
    const y = colHeights[shortestCol]

    // Maintain aspect ratio based on original panel size
    const aspect = panel.transform.size.height / panel.transform.size.width
    const h = colWidth * aspect

    colHeights[shortestCol] = y + h + gutter

    return {
      ...panel,
      transform: {
        ...DEFAULT_TRANSFORM,
        ...panel.transform,
        position: { x, y },
        size: { width: colWidth, height: h }
      }
    }
  })
}
