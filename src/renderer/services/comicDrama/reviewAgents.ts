/**
 * @file Review Agents — multi-round LLM review for comic-drama content.
 *
 * Runs 3 sequential review rounds (story, visual, consistency) with distinct
 * system prompts. Each round produces a structured review with scores and
 * issues. These are combined into a single ReviewReport.
 *
 * NOTE: This is NOT an agent system — it's 3 sequential LLM calls with
 * different system prompts.
 */

import AiProvider, { type AiProviderConfig } from '@renderer/aiCore/AiProvider'
import type { Model, Provider } from '@renderer/types'
import * as z from 'zod'
import { loggerService } from '@logger'
import type { ScriptContent, StoryboardPanel, CharacterProfile } from '@shared/data/types/comicDrama'

const logger = loggerService.withContext('ReviewAgents')

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

export interface ReviewInput {
  script: ScriptContent
  panels?: StoryboardPanel[]
  panelImageUrls?: Map<string, string>
}

export interface StoryReview {
  score: number
  plotCoherence: number
  characterDepth: number
  dialogueQuality: number
  pacing: number
  issues: string[]
}

export interface VisualReview {
  score: number
  composition: number
  styleConsistency: number
  readability: number
  issues: string[]
}

export interface ConsistencyReview {
  score: number
  characterConsistency: number
  styleConsistency: number
  sceneContinuity: number
  issues: string[]
}

export interface ReviewReport {
  overallScore: number
  passed: boolean
  reviews: {
    story: StoryReview
    visual: VisualReview
    consistency: ConsistencyReview
  }
  suggestions: string[]
}

// ---------------------------------------------------------------------------
// System prompts
// ---------------------------------------------------------------------------

const STORY_REVIEWER_PROMPT = `你是一位漫画编剧评审专家。请对以下漫画剧本进行评审。

请严格按照以下JSON格式返回评审结果（不要markdown代码块，直接返回JSON）：
{
  "score": <0-100总分>,
  "plotCoherence": <0-100 情节连贯性>,
  "characterDepth": <0-100 角色深度>,
  "dialogueQuality": <0-100 对话质量>,
  "pacing": <0-100 节奏>,
  "issues": ["具体问题1", "具体问题2", ...]
}

评审标准：
- plotCoherence: 故事情节是否连贯、有逻辑、有起承转合
- characterDepth: 角色是否有立体感、动机是否合理
- dialogueQuality: 对话是否自然、有个性、推动剧情
- pacing: 故事节奏是否合理，是否有拖沓或仓促的部分
- issues: 列出所有发现的具体问题

只返回JSON，不要解释。`

const VISUAL_REVIEWER_PROMPT = `你是一位漫画视觉设计评审专家。请对以下漫画分镜进行视觉评审。

请严格按照以下JSON格式返回评审结果（不要markdown代码块，直接返回JSON）：
{
  "score": <0-100总分>,
  "composition": <0-100 构图质量>,
  "styleConsistency": <0-100 风格一致性>,
  "readability": <0-100 可读性>,
  "issues": ["具体问题1", "具体问题2", ...]
}

评审标准：
- composition: 每个分镜的构图是否合理，视觉焦点是否清晰
- styleConsistency: 各分镜之间的画风、色调是否一致
- readability: 分镜是否容易理解，画面信息是否清晰
- issues: 列出所有发现的视觉问题

只返回JSON，不要解释。`

const CONSISTENCY_REVIEWER_PROMPT = `你是一位漫画质量审核专家，专注于角色和风格一致性。请对以下漫画内容进行一致性审核。

请严格按照以下JSON格式返回审核结果（不要markdown代码块，直接返回JSON）：
{
  "score": <0-100总分>,
  "characterConsistency": <0-100 角色一致性>,
  "styleConsistency": <0-100 画风一致性>,
  "sceneContinuity": <0-100 场景连贯性>,
  "issues": ["具体问题1", "具体问题2", ...]
}

评审标准：
- characterConsistency: 各分镜中同一角色的外貌、穿着是否一致
- styleConsistency: 整体画风、线条风格是否统一
- sceneContinuity: 场景之间的空间关系、时间线是否连贯
- issues: 列出所有发现的一致性问题

只返回JSON，不要解释。`

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

const aiConfig: AiProviderConfig = {
  assistant: { id: '__comic_review__', name: 'ComicReviewer', prompt: '', type: 'comic', topics: [] },
  callType: 'comic-review',
  streamOutput: false,
  enableReasoning: false,
  isPromptToolUse: false,
  isSupportedToolUse: false,
  enableWebSearch: false,
  enableGenerateImage: false,
  enableUrlContext: false
}

/**
 * Call the LLM with a system prompt and user content, returning raw text.
 */
async function callLLM(systemPrompt: string, userContent: string, model: Model, provider: Provider): Promise<string> {
  const ai = new AiProvider(model, provider)

  const { getText } = await ai.completions(
    model.id,
    {
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userContent }
      ]
    },
    aiConfig
  )

  return getText()
}

/**
 * Strip possible markdown fences and parse JSON with Zod validation.
 */
function safeParseJson<T>(jsonStr: string, schema: z.ZodType<T>): T {
  const cleaned = jsonStr
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim()
  return schema.parse(JSON.parse(cleaned))
}

// Schemas for LLM review responses
const StoryReviewSchema = z.object({
  score: z.number(),
  plotCoherence: z.number(),
  characterDepth: z.number(),
  dialogueQuality: z.number(),
  pacing: z.number(),
  issues: z.array(z.string())
})

const VisualReviewSchema = z.object({
  score: z.number(),
  composition: z.number(),
  styleConsistency: z.number(),
  readability: z.number(),
  issues: z.array(z.string())
})

const ConsistencyReviewSchema = z.object({
  score: z.number(),
  characterConsistency: z.number(),
  styleConsistency: z.number(),
  sceneContinuity: z.number(),
  issues: z.array(z.string())
})

// ---------------------------------------------------------------------------
// Round 1 — Story Review
// ---------------------------------------------------------------------------

async function runStoryReview(script: ScriptContent, model: Model, provider: Provider): Promise<StoryReview> {
  logger.info('Round 1: Story review starting')

  const userContent = JSON.stringify({
    title: script.title,
    genre: script.genre,
    synopsis: script.synopsis,
    characters: script.characters.map((c) => ({ name: c.name, description: c.description })),
    actCount: script.acts.length,
    acts: script.acts.map((act) => ({
      title: act.title,
      sceneCount: act.scenes.length,
      scenes: act.scenes.map((scene) => ({
        title: scene.title,
        setting: scene.setting,
        panelCount: scene.panels.length,
        panels: scene.panels.map((p) => ({
          description: p.description,
          dialogue: p.dialogue.map((d) => ({ character: d.characterId, text: d.text })),
          emotion: p.emotion
        }))
      }))
    }))
  })

  const raw = await callLLM(STORY_REVIEWER_PROMPT, userContent, model, provider)
  const review = safeParseJson(raw, StoryReviewSchema)

  logger.info('Story review complete', { score: review.score })
  return review
}

// ---------------------------------------------------------------------------
// Round 2 — Visual Review
// ---------------------------------------------------------------------------

async function runVisualReview(panels: StoryboardPanel[], model: Model, provider: Provider): Promise<VisualReview> {
  logger.info('Round 2: Visual review starting')

  const userContent = JSON.stringify({
    panelCount: panels.length,
    panels: panels.map((p) => ({
      sequence: p.sequence,
      sceneDescription: p.sceneDescription,
      shotType: p.shotType,
      emotion: p.emotion,
      characterCount: p.characters.length,
      characters: p.characters.map((c) => ({
        id: c.characterId,
        action: c.action,
        expression: c.expression,
        position: c.position
      }))
    }))
  })

  const raw = await callLLM(VISUAL_REVIEWER_PROMPT, userContent, model, provider)
  const review = safeParseJson(raw, VisualReviewSchema)

  logger.info('Visual review complete', { score: review.score })
  return review
}

// ---------------------------------------------------------------------------
// Round 3 — Consistency Review
// ---------------------------------------------------------------------------

async function runConsistencyReview(
  script: ScriptContent,
  panels: StoryboardPanel[],
  model: Model,
  provider: Provider
): Promise<ConsistencyReview> {
  logger.info('Round 3: Consistency review starting')

  const userContent = JSON.stringify({
    characters: script.characters.map((c) => ({
      name: c.name,
      description: c.description,
      features: c.features
    })),
    panelCount: panels.length,
    panels: panels.map((p) => ({
      sequence: p.sequence,
      sceneDescription: p.sceneDescription,
      characters: p.characters.map((c) => c.characterId),
      shotType: p.shotType,
      emotion: p.emotion
    }))
  })

  const raw = await callLLM(CONSISTENCY_REVIEWER_PROMPT, userContent, model, provider)
  const review = safeParseJson(raw, ConsistencyReviewSchema)

  logger.info('Consistency review complete', { score: review.score })
  return review
}

// ---------------------------------------------------------------------------
// Default reviews (used when panels are missing)
// ---------------------------------------------------------------------------

const DEFAULT_VISUAL_REVIEW: VisualReview = {
  score: 75,
  composition: 75,
  styleConsistency: 75,
  readability: 75,
  issues: ['No storyboard panels provided for visual review — using default score']
}

const DEFAULT_CONSISTENCY_REVIEW: ConsistencyReview = {
  score: 75,
  characterConsistency: 75,
  styleConsistency: 75,
  sceneContinuity: 75,
  issues: ['No storyboard panels provided for consistency review — using default score']
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Run the full 3-round review pipeline.
 *
 * All three rounds run sequentially:
 *  1. Story review — evaluates plot, characters, dialogue, pacing
 *  2. Visual review — evaluates composition, style, readability
 *  3. Consistency review — evaluates character/style/scene consistency
 *
 * Rounds 2 & 3 require storyboard panels; if none are provided, they return
 * default 75-point reviews with an informational note.
 */
export async function runReview(input: ReviewInput, model: Model, provider: Provider): Promise<ReviewReport> {
  try {
    logger.info('Starting 3-round review pipeline')

    // Round 1: Story review (always runs)
    const story = await runStoryReview(input.script, model, provider)

    // Round 2: Visual review
    const visual =
      input.panels && input.panels.length > 0
        ? await runVisualReview(input.panels, model, provider)
        : DEFAULT_VISUAL_REVIEW

    // Round 3: Consistency review
    const consistency =
      input.panels && input.panels.length > 0
        ? await runConsistencyReview(input.script, input.panels, model, provider)
        : DEFAULT_CONSISTENCY_REVIEW

    // Combine into final report
    const overallScore = Math.round((story.score + visual.score + consistency.score) / 3)
    const passed = overallScore >= 75

    const suggestions = [...story.issues, ...visual.issues, ...consistency.issues]

    const report: ReviewReport = {
      overallScore,
      passed,
      reviews: { story, visual, consistency },
      suggestions
    }

    logger.info('Review pipeline complete', { overallScore, passed, suggestionCount: suggestions.length })

    return report
  } catch (error) {
    logger.error('runReview failed', error)
    throw error
  }
}
