/**
 * @file Prompt Enhancer — professional prompt engineering utilities.
 *
 * Provides weight syntax, BREAK region separators, negative-prompt
 * libraries, scene templates, LLM-based expansion, token estimation,
 * style blending, and prompt analysis.
 */

import { loggerService } from '@logger'
import AiProvider, { type AiProviderConfig } from '@renderer/aiCore/AiProvider'
import type { Model, Provider } from '@renderer/types'

const logger = loggerService.withContext('PromptEnhancer')

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

export interface WeightToken {
  text: string
  weight: number
}

export interface ScenePromptTemplate {
  id: string
  name: string
  positiveTemplate: string
  negativeTemplate: string
  tags: string[]
}

export interface PromptAnalysis {
  tokenCount: number
  wordCount: number
  hasWeights: boolean
  hasBreaks: boolean
  conflicts: string[]
  suggestions: string[]
}

// ---------------------------------------------------------------------------
// Weight syntax helpers
// ---------------------------------------------------------------------------

const WEIGHT_REGEX = /\(([^)]+):([0-9.]+)\)/g

/** Wrap text in weight syntax: `(text:1.3)`. */
export function addWeight(text: string, weight: number): string {
  const clamped = Math.max(0.1, Math.min(2.0, weight))
  return `(${text}:${clamped})`
}

/** Remove all weight wrappers, leaving plain text. */
export function removeWeight(text: string): string {
  return text.replace(WEIGHT_REGEX, '$1')
}

/** Parse all weight tokens from a prompt string. */
export function parseWeights(text: string): WeightToken[] {
  const tokens: WeightToken[] = []
  let lastIndex = 0
  let match: RegExpExecArray | null

  const regex = new RegExp(WEIGHT_REGEX.source, 'g')
  while ((match = regex.exec(text)) !== null) {
    // Un-weighted text before this match
    if (match.index > lastIndex) {
      const plain = text.slice(lastIndex, match.index).trim()
      if (plain) tokens.push({ text: plain, weight: 1.0 })
    }
    tokens.push({ text: match[1], weight: parseFloat(match[2]) })
    lastIndex = regex.lastIndex
  }

  // Trailing un-weighted text
  if (lastIndex < text.length) {
    const plain = text.slice(lastIndex).trim()
    if (plain) tokens.push({ text: plain, weight: 1.0 })
  }

  return tokens
}

// ---------------------------------------------------------------------------
// BREAK / region separators
// ---------------------------------------------------------------------------

/** Join region descriptions with BREAK keyword. */
export function addBreak(regions: string[]): string {
  return regions.filter(Boolean).join(' BREAK ')
}

// ---------------------------------------------------------------------------
// Negative prompt library
// ---------------------------------------------------------------------------

const NEGATIVE_CATEGORIES: Record<string, string[]> = {
  body: [
    'bad anatomy',
    'bad hands',
    'extra fingers',
    'missing fingers',
    'extra limbs',
    'missing arms',
    'missing legs',
    'extra arms',
    'extra legs',
    'mutated hands',
    'poorly drawn hands',
    'poorly drawn face'
  ],
  background: [
    'cluttered background',
    'messy background',
    'text watermark',
    'logo watermark',
    'signature',
    'cropped',
    'out of frame'
  ],
  lighting: [
    'overexposed',
    'underexposed',
    'bad lighting',
    'harsh shadows',
    'lens flare',
    'grain',
    'chromatic aberration'
  ],
  color: ['desaturated', 'oversaturated', 'color cast', 'muddy colors', 'bleached', 'washed out'],
  style: [
    'lowres',
    'low quality',
    'worst quality',
    'jpeg artifacts',
    'compression artifacts',
    'blurry',
    'glitch',
    'pixelated',
    'duplicate'
  ]
}

/** Get negative prompts by category name. */
export function getNegativePresets(category: string): string[] {
  return NEGATIVE_CATEGORIES[category] ?? []
}

// ---------------------------------------------------------------------------
// Scene prompt templates
// ---------------------------------------------------------------------------

const SCENE_TEMPLATES: ScenePromptTemplate[] = [
  {
    id: 'battle',
    name: '战斗场景',
    positiveTemplate: 'dynamic action scene, fighting, dramatic lighting, motion blur, energy effects, {subject}',
    negativeTemplate: 'static pose, calm, peaceful',
    tags: ['action', 'battle']
  },
  {
    id: 'romance',
    name: '恋爱场景',
    positiveTemplate:
      'romantic atmosphere, soft lighting, warm colors, gentle expressions, {subject}, bokeh background',
    negativeTemplate: 'violent, aggressive, cold',
    tags: ['romance', 'love']
  },
  {
    id: 'classroom',
    name: '教室',
    positiveTemplate: 'classroom interior, school desks, blackboard, natural light from windows, {subject}',
    negativeTemplate: 'outdoor, forest, destruction',
    tags: ['school', 'indoor']
  },
  {
    id: 'city',
    name: '城市',
    positiveTemplate: 'urban cityscape, skyscrapers, neon lights, bustling street, night scene, {subject}',
    negativeTemplate: 'rural, nature, empty',
    tags: ['urban', 'city']
  },
  {
    id: 'forest',
    name: '森林',
    positiveTemplate: 'dense forest, tall trees, sunlight through canopy, mystical atmosphere, {subject}',
    negativeTemplate: 'urban, concrete, indoor',
    tags: ['nature', 'forest']
  },
  {
    id: 'rain',
    name: '雨天',
    positiveTemplate: 'rainy scene, wet reflections, puddles, overcast sky, moody atmosphere, {subject}',
    negativeTemplate: 'sunny, bright, desert',
    tags: ['weather', 'rain']
  },
  {
    id: 'night',
    name: '夜晚',
    positiveTemplate: 'night scene, moonlight, starry sky, dark atmosphere, cinematic lighting, {subject}',
    negativeTemplate: 'daytime, bright, sunny',
    tags: ['night', 'dark']
  },
  {
    id: 'sunset',
    name: '日落',
    positiveTemplate: 'golden hour, sunset sky, warm orange and pink clouds, silhouette, {subject}',
    negativeTemplate: 'night, cold colors',
    tags: ['sunset', 'golden hour']
  },
  {
    id: 'beach',
    name: '海滩',
    positiveTemplate: 'beach scene, ocean waves, sandy shore, clear sky, bright sunlight, {subject}',
    negativeTemplate: 'indoor, urban, snow',
    tags: ['beach', 'ocean']
  },
  {
    id: 'space',
    name: '太空',
    positiveTemplate: 'outer space, stars, nebula, futuristic, zero gravity, {subject}',
    negativeTemplate: 'earth, ground, nature',
    tags: ['sci-fi', 'space']
  },
  {
    id: 'ruins',
    name: '废墟',
    positiveTemplate: 'ancient ruins, crumbling stone, overgrown vegetation, dramatic lighting, {subject}',
    negativeTemplate: 'modern, pristine, new',
    tags: ['ruins', 'adventure']
  },
  {
    id: 'cafe',
    name: '咖啡厅',
    positiveTemplate: 'cozy cafe interior, warm lighting, coffee cups, window seat, {subject}',
    negativeTemplate: 'factory, warehouse, outdoor',
    tags: ['indoor', 'cafe']
  },
  {
    id: 'snow',
    name: '雪景',
    positiveTemplate: 'winter snow scene, snowflakes, white landscape, cold atmosphere, {subject}',
    negativeTemplate: 'summer, hot, desert',
    tags: ['winter', 'snow']
  },
  {
    id: 'concert',
    name: '演唱会',
    positiveTemplate: 'concert stage, spotlights, crowd, music performance, energetic, {subject}',
    negativeTemplate: 'quiet, empty, library',
    tags: ['music', 'performance']
  },
  {
    id: 'hospital',
    name: '医院',
    positiveTemplate: 'hospital corridor, white walls, fluorescent lighting, sterile, {subject}',
    negativeTemplate: 'outdoor, forest, colorful',
    tags: ['hospital', 'indoor']
  },
  {
    id: 'festival',
    name: '祭典/节日',
    positiveTemplate: 'festival scene, lanterns, decorations, crowd, festive atmosphere, {subject}',
    negativeTemplate: 'empty, dark, lonely',
    tags: ['festival', 'celebration']
  },
  {
    id: 'train',
    name: '列车',
    positiveTemplate: 'train interior, window view, seats, passing landscape, {subject}',
    negativeTemplate: 'flying, underwater',
    tags: ['transport', 'train']
  },
  {
    id: 'rooftop',
    name: '天台',
    positiveTemplate: 'rooftop, city skyline view, wind, sky, railing, {subject}',
    negativeTemplate: 'underground, basement',
    tags: ['rooftop', 'outdoor']
  },
  {
    id: 'library',
    name: '图书馆',
    positiveTemplate: 'library interior, bookshelves, reading desk, warm lighting, quiet, {subject}',
    negativeTemplate: 'noisy, outdoor, stadium',
    tags: ['indoor', 'library']
  },
  {
    id: 'underwater',
    name: '水下',
    positiveTemplate: 'underwater scene, deep ocean, light rays through water, bubbles, {subject}',
    negativeTemplate: 'sky, flying, desert',
    tags: ['underwater', 'ocean']
  }
]

/** Get a scene template by type id. */
export function getSceneTemplate(sceneType: string): ScenePromptTemplate {
  return SCENE_TEMPLATES.find((t) => t.id === sceneType) ?? SCENE_TEMPLATES[0]
}

// ---------------------------------------------------------------------------
// Token estimation (rough CLIP-style approximation)
// ---------------------------------------------------------------------------

/** Roughly estimate CLIP tokens for a prompt. ~0.75 tokens per word for English, varies for CJK. */
export function estimateTokens(prompt: string): number {
  if (!prompt) return 0

  // Split CJK and Latin segments
  const cjkChars = (prompt.match(/[\u4e00-\u9fff\u3040-\u309f\u30a0-\u30ff]/g) ?? []).length
  const latinWords = prompt
    .replace(/[\u4e00-\u9fff\u3040-\u309f\u30a0-\u30ff]/g, ' ')
    .split(/\s+/)
    .filter(Boolean).length

  // CJK: ~1.5 chars per token, Latin: ~0.75 words per token
  return Math.ceil(cjkChars / 1.5 + latinWords / 0.75)
}

// ---------------------------------------------------------------------------
// Prompt analysis
// ---------------------------------------------------------------------------

const CONFLICT_PAIRS: Array<[string, string]> = [
  ['monochrome', 'colorful'],
  ['daytime', 'night'],
  ['sunny', 'rainy'],
  ['realistic', 'anime'],
  ['photorealistic', 'cartoon']
]

/** Analyze a prompt for tokens, weights, breaks, conflicts, and suggestions. */
export function analyzePrompt(prompt: string): PromptAnalysis {
  const cleaned = removeWeight(prompt)
  const words = cleaned.split(/\s+/).filter(Boolean)
  const wordCount = words.length
  const tokenCount = estimateTokens(prompt)
  const hasWeights = WEIGHT_REGEX.test(prompt)
  const hasBreaks = prompt.includes('BREAK')

  // Detect conflicts
  const lowerPrompt = prompt.toLowerCase()
  const conflicts: string[] = []
  for (const [a, b] of CONFLICT_PAIRS) {
    if (lowerPrompt.includes(a) && lowerPrompt.includes(b)) {
      conflicts.push(`"${a}" conflicts with "${b}"`)
    }
  }

  // Suggestions
  const suggestions: string[] = []
  if (tokenCount > 75) suggestions.push('Prompt exceeds 75 tokens — consider simplifying')
  if (!hasWeights && wordCount > 10) suggestions.push('Consider using weights to emphasize key elements')
  if (!hasBreaks && wordCount > 30) suggestions.push('Consider using BREAK for regional prompts')
  if (!prompt.includes('masterpiece') && !prompt.includes('best quality')) {
    suggestions.push('Adding "masterpiece, best quality" may improve output')
  }

  return { tokenCount, wordCount, hasWeights, hasBreaks, conflicts, suggestions }
}

// ---------------------------------------------------------------------------
// Style blending
// ---------------------------------------------------------------------------

/**
 * Blend two style descriptions by weight ratio.
 * E.g. blendStyles('anime', 'watercolor', 0.7) →
 *   "(anime style:1.4), (watercolor:0.6)"
 */
export function blendStyles(style1: string, style2: string, ratio: number): string {
  const clamped = Math.max(0.0, Math.min(1.0, ratio))
  const w1 = Math.round(clamped * 2 * 10) / 10
  const w2 = Math.round((1 - clamped) * 2 * 10) / 10
  return `${addWeight(`${style1} style`, w1)}, ${addWeight(`${style2} style`, w2)}`
}

// ---------------------------------------------------------------------------
// LLM-based prompt enhancement
// ---------------------------------------------------------------------------

/**
 * Enhance a prompt using LLM. Modes:
 * - expand: elaborate the prompt with more detail
 * - simplify: reduce to core keywords
 * - translate: translate to English for image-gen compatibility
 */
export async function enhancePrompt(
  prompt: string,
  mode: 'expand' | 'simplify' | 'translate',
  model?: Model,
  provider?: Provider
): Promise<string> {
  logger.info('Enhancing prompt', { mode, promptLength: prompt.length })

  // System prompts per mode
  const systemPrompts: Record<string, string> = {
    expand:
      'You are an expert Stable Diffusion prompt engineer. Expand the given prompt into a detailed, rich image-generation prompt. Keep the original meaning. Add quality tags like "masterpiece, best quality". Output ONLY the enhanced prompt, nothing else.',
    simplify:
      'You are an expert Stable Diffusion prompt engineer. Simplify the given prompt to its essential keywords, keeping the most important visual elements. Use comma-separated tags. Output ONLY the simplified prompt.',
    translate:
      'You are an expert Stable Diffusion prompt engineer. Translate the given prompt to English, keeping it optimized for image generation with comma-separated tags. Output ONLY the translated prompt.'
  }

  if (!model || !provider) {
    // Fallback: simple heuristic enhancement
    logger.warn('No model/provider, using heuristic prompt enhancement')
    return heuristicEnhance(prompt, mode)
  }

  try {
    const ai = new AiProvider(model, provider)
    const config: AiProviderConfig = {
      assistant: {
        id: '__prompt_enhancer__',
        name: 'PromptEnhancer',
        prompt: '',
        type: 'comic',
        topics: []
      },
      callType: 'comic-prompt',
      streamOutput: false,
      enableReasoning: false,
      isPromptToolUse: false,
      isSupportedToolUse: false,
      enableWebSearch: false,
      enableGenerateImage: false,
      enableUrlContext: false
    }

    const { getText } = await ai.completions(
      model.id,
      {
        messages: [
          { role: 'system', content: systemPrompts[mode] },
          { role: 'user', content: prompt }
        ]
      },
      config
    )

    const enhanced = getText().trim()
    logger.info('LLM prompt enhancement complete', { mode, outputLength: enhanced.length })
    return enhanced
  } catch (error) {
    logger.warn('LLM enhancement failed, using heuristic fallback', error as Error)
    return heuristicEnhance(prompt, mode)
  }
}

/** Heuristic fallback when no LLM is available. */
function heuristicEnhance(prompt: string, mode: 'expand' | 'simplify' | 'translate'): string {
  switch (mode) {
    case 'expand':
      return `${prompt}, masterpiece, best quality, highly detailed, sharp focus, 8k uhd`
    case 'simplify': {
      // Take the first 5 comma-separated segments
      const parts = prompt
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
      return parts.slice(0, 5).join(', ')
    }
    case 'translate':
      // No-op heuristic — return as-is (a real translator would need an LLM)
      return prompt
  }
}
