/**
 * @file Annotation System — team collaboration annotations & AI-assisted review.
 *
 * Supports rectangle, arrow, freehand, text, and voice annotations with
 * threaded replies, resolution tracking, and AI-powered fix suggestions.
 */

import { loggerService } from '@logger'
import * as z from 'zod'
import AiProvider from '@renderer/aiCore/AiProvider'
import type { Model, Provider } from '@renderer/types'

const logger = loggerService.withContext('AnnotationSystem')

// ---------------------------------------------------------------------------
// Zod schemas for import validation
// ---------------------------------------------------------------------------

const PointSchema = z.object({ x: z.number(), y: z.number() })

const AnnotationDataSchema = z.object({
  rect: z.object({ x: z.number(), y: z.number(), w: z.number(), h: z.number() }).optional(),
  arrowStart: PointSchema.optional(),
  arrowEnd: PointSchema.optional(),
  path: z.array(PointSchema).optional(),
  textContent: z.string().optional(),
  audioUrl: z.string().optional()
})

const AnnotationReplySchema = z.object({
  id: z.string().min(1),
  author: z.string(),
  content: z.string(),
  timestamp: z.number()
})

const AnnotationSchema = z.object({
  id: z.string().min(1),
  projectId: z.string(),
  pageIndex: z.number(),
  type: z.enum(['rectangle', 'arrow', 'freehand', 'text', 'voice']),
  status: z.enum(['open', 'resolved', 'wontfix']),
  author: z.string(),
  createdAt: z.number(),
  updatedAt: z.number(),
  data: AnnotationDataSchema,
  comment: z.string(),
  replies: z.array(AnnotationReplySchema)
})

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

export type AnnotationType = 'rectangle' | 'arrow' | 'freehand' | 'text' | 'voice'
export type AnnotationStatus = 'open' | 'resolved' | 'wontfix'

export interface Point {
  x: number
  y: number
}

export interface AnnotationData {
  /** For rectangle: {x,y,w,h} */
  rect?: { x: number; y: number; w: number; h: number }
  /** For arrow: start & end points */
  arrowStart?: Point
  arrowEnd?: Point
  /** For freehand: path points */
  path?: Point[]
  /** For text annotation */
  textContent?: string
  /** For voice: audio blob URL */
  audioUrl?: string
}

export interface AnnotationReply {
  id: string
  author: string
  content: string
  timestamp: number
}

export interface Annotation {
  id: string
  projectId: string
  pageIndex: number
  type: AnnotationType
  status: AnnotationStatus
  author: string
  createdAt: number
  updatedAt: number
  data: AnnotationData
  comment: string
  replies: AnnotationReply[]
}

export interface CreateAnnotationParams {
  projectId: string
  pageIndex: number
  type: AnnotationType
  author: string
  data: AnnotationData
  comment: string
}

export interface PanelData {
  index: number
  imageUrl?: string
  dialogues: { text: string }[]
  narration?: string
  sceneDescription?: string
  width: number
  height: number
}

// ---------------------------------------------------------------------------
// Annotation store (in-memory, keyed by projectId)
// ---------------------------------------------------------------------------

const store = new Map<string, Annotation[]>()

function getList(projectId: string): Annotation[] {
  let list = store.get(projectId)
  if (!list) {
    list = []
    store.set(projectId, list)
  }
  return list
}

// ---------------------------------------------------------------------------
// CRUD
// ---------------------------------------------------------------------------

export function createAnnotation(params: CreateAnnotationParams): Annotation {
  const now = Date.now()
  const annotation: Annotation = {
    id: `ann-${now}-${Math.random().toString(36).slice(2, 6)}`,
    projectId: params.projectId,
    pageIndex: params.pageIndex,
    type: params.type,
    status: 'open',
    author: params.author,
    createdAt: now,
    updatedAt: now,
    data: params.data,
    comment: params.comment,
    replies: []
  }

  getList(params.projectId).push(annotation)
  logger.info('Created annotation', { id: annotation.id, type: params.type })
  return annotation
}

export function addReply(annotationId: string, content: string): AnnotationReply {
  const reply: AnnotationReply = {
    id: `reply-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    author: 'current-user', // Would come from auth context in production
    content,
    timestamp: Date.now()
  }

  for (const list of store.values()) {
    const found = list.find((a) => a.id === annotationId)
    if (found) {
      found.replies.push(reply)
      found.updatedAt = Date.now()
      logger.info('Added reply to annotation', { annotationId, replyId: reply.id })
      return reply
    }
  }

  logger.warn('Annotation not found for reply', { annotationId })
  return reply
}

export function resolveAnnotation(annotationId: string): void {
  for (const list of store.values()) {
    const found = list.find((a) => a.id === annotationId)
    if (found) {
      found.status = 'resolved'
      found.updatedAt = Date.now()
      logger.info('Resolved annotation', { annotationId })
      return
    }
  }
  logger.warn('Annotation not found to resolve', { annotationId })
}

export function getAnnotationsForPage(projectId: string, pageIndex: number): Annotation[] {
  return getList(projectId).filter((a) => a.pageIndex === pageIndex)
}

// ---------------------------------------------------------------------------
// AI-assisted fix suggestions
// ---------------------------------------------------------------------------

export async function aiSuggestFix(annotation: Annotation, model?: Model, providerObj?: Provider): Promise<string> {
  if (!model || !providerObj) {
    return mockSuggestFix(annotation)
  }

  try {
    const ai = new AiProvider(model, providerObj)
    const prompt = `Analyze this comic panel annotation and suggest a fix.\nType: ${annotation.type}\nComment: ${annotation.comment}\nData: ${JSON.stringify(annotation.data)}\n\nProvide a concise, actionable fix suggestion.`

    const { getText } = await ai.completions(
      model.id,
      {
        messages: [
          {
            role: 'system',
            content: 'You are a comic production assistant. Provide brief, practical fix suggestions.'
          },
          { role: 'user', content: prompt }
        ],
        enableWebSearch: false,
        enableGenerateImage: false,
        enableUrlContext: false
      },
      {}
    )

    const response = await getText()
    return response.trim() || 'No suggestion available.'
  } catch (err) {
    logger.warn('AI suggestion failed, using mock', err as Error)
    return mockSuggestFix(annotation)
  }
}

function mockSuggestFix(annotation: Annotation): string {
  const comment = annotation.comment.toLowerCase()
  if (comment.includes('overflow') || comment.includes('溢出')) {
    return 'Reduce font size by 1-2px or expand the bubble width by 15%. Consider splitting text into two bubbles.'
  }
  if (comment.includes('color') || comment.includes('色彩') || comment.includes('颜色')) {
    return 'Check the project color scheme. Use the Color Manager to apply a consistent palette across all panels.'
  }
  if (comment.includes('composition') || comment.includes('构图')) {
    return 'Apply rule-of-thirds grid. Move the focal point to an intersection. Ensure the character sight-line follows the reading direction.'
  }
  if (comment.includes('consistent') || comment.includes('一致')) {
    return 'Use the Consistency Checker to identify deviations. Re-render with the same style prompt and seed.'
  }
  return 'Review the annotation details and adjust the panel accordingly. Consider using the built-in review agents for a comprehensive check.'
}

// ---------------------------------------------------------------------------
// Auto-detect issues in a panel
// ---------------------------------------------------------------------------

export async function autoDetectIssues(panel: PanelData, model?: Model, providerObj?: Provider): Promise<Annotation[]> {
  const issues: Annotation[] = []
  const projectId = 'auto-detect'
  const now = Date.now()

  // Rule-based checks (no LLM needed)

  // 1. Text overflow check
  for (const d of panel.dialogues) {
    if (d.text.length > 50) {
      issues.push({
        id: `auto-${now}-1`,
        projectId,
        pageIndex: panel.index,
        type: 'text',
        status: 'open',
        author: 'system',
        createdAt: now,
        updatedAt: now,
        data: { textContent: `Long dialogue (${d.text.length} chars): may overflow bubble` },
        comment: `Dialogue is ${d.text.length} characters — consider splitting or reducing font size.`,
        replies: []
      })
    }
  }

  // 2. Missing scene description
  if (!panel.sceneDescription || panel.sceneDescription.trim().length === 0) {
    issues.push({
      id: `auto-${now}-2`,
      projectId,
      pageIndex: panel.index,
      type: 'text',
      status: 'open',
      author: 'system',
      createdAt: now,
      updatedAt: now,
      data: {},
      comment: 'Panel has no scene description. This may lead to inconsistent image generation.',
      replies: []
    })
  }

  // 3. Very large panel (potential performance issue)
  if (panel.width * panel.height > 4000 * 4000) {
    issues.push({
      id: `auto-${now}-3`,
      projectId,
      pageIndex: panel.index,
      type: 'text',
      status: 'open',
      author: 'system',
      createdAt: now,
      updatedAt: now,
      data: {},
      comment: `Panel resolution ${panel.width}x${panel.height} is very large. Consider downscaling for better performance.`,
      replies: []
    })
  }

  // 4. No dialogues (might be intentional, but flag as info)
  if (panel.dialogues.length === 0 && !panel.narration) {
    issues.push({
      id: `auto-${now}-4`,
      projectId,
      pageIndex: panel.index,
      type: 'text',
      status: 'open',
      author: 'system',
      createdAt: now,
      updatedAt: now,
      data: {},
      comment: 'Panel has no dialogue or narration. Verify this is intentional (e.g., silent establishing shot).',
      replies: []
    })
  }

  logger.info('Auto-detected issues', { panelIndex: panel.index, count: issues.length })
  return issues
}

// ---------------------------------------------------------------------------
// Import / export annotations
// ---------------------------------------------------------------------------

export function exportAnnotations(annotations: Annotation[]): string {
  return JSON.stringify(annotations, null, 2)
}

export function importAnnotations(data: string): Annotation[] {
  try {
    return z.array(AnnotationSchema).parse(JSON.parse(data))
  } catch (err) {
    logger.error('Failed to import annotations', err as Error)
    return []
  }
}
