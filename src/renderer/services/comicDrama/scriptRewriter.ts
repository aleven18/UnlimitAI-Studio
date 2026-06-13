/**
 * @file Script Rewriter — LLM-driven script enhancement tools.
 *
 * Provides continuation, dialogue optimization, plot twist suggestions,
 * pacing analysis, and character arc analysis for comic-drama scripts.
 */

import AiProvider, { type AiProviderConfig } from '@renderer/aiCore/AiProvider'
import type { Model, Provider } from '@renderer/types'
import { loggerService } from '@logger'
import type { ScriptScene, ScriptPanel, Dialogue, CharacterProfile } from '@shared/data/types/comicDrama'

const logger = loggerService.withContext('ScriptRewriter')

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

export interface ScriptContext {
  title: string
  genre: string | null
  synopsis: string | null
  previousScenes: ScriptScene[]
  characters: CharacterProfile[]
}

export interface ScriptContinuation {
  scene: ScriptScene
  hook: string
  confidence: number // 0-1
}

export interface PlotTwistSuggestion {
  title: string
  description: string
  impactLevel: 'minor' | 'moderate' | 'major' | 'earthquake'
  affectedCharacters: string[]
  setupHints: string[]
}

export interface PacingAnalysis {
  overallPace: 'too_slow' | 'slow' | 'balanced' | 'fast' | 'too_fast'
  actBreakdown: { actIndex: number; label: string; pace: string; suggestion: string }[]
  tensionCurve: number[] // 0-10 per scene
  recommendation: string
}

export interface CharacterArcAnalysis {
  characterId: string
  arcStage: 'introduction' | 'rising' | 'climax' | 'falling' | 'resolution' | 'flat'
  growthDirection: 'positive' | 'negative' | 'neutral' | 'complex'
  emotionalJourney: { scene: string; emotion: string; intensity: number }[]
  consistencyScore: number // 0-1
  suggestions: string[]
}

// ---------------------------------------------------------------------------
// Helper: call LLM with JSON parse
// ---------------------------------------------------------------------------

async function callLLM<T>(
  systemPrompt: string,
  userMessage: string,
  model: Model,
  provider: Provider,
  fallback: T
): Promise<T> {
  const ai = new AiProvider(model, provider)
  const config: AiProviderConfig = {
    assistant: {
      id: '__script_rewriter__',
      name: 'ScriptRewriter',
      prompt: '',
      type: 'comic',
      topics: []
    },
    callType: 'comic-rewrite',
    streamOutput: false,
    enableReasoning: false,
    isPromptToolUse: false,
    isSupportedToolUse: false,
    enableWebSearch: false,
    enableGenerateImage: false,
    enableUrlContext: false
  }

  try {
    const { getText } = await ai.completions(
      model.id,
      {
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userMessage }
        ]
      },
      config
    )

    const raw = getText()
    const jsonStr = raw
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim()
    return JSON.parse(jsonStr) as T
  } catch (error) {
    logger.warn('LLM call failed, returning fallback', error as Error)
    return fallback
  }
}

// ---------------------------------------------------------------------------
// Continuation
// ---------------------------------------------------------------------------

const CONTINUATION_PROMPT = `You are a professional comic-drama screenwriter. Given the story context and previous scenes, write the NEXT scene as JSON. Return ONLY raw JSON (no markdown).

{
  "scene": {
    "title": "string | null",
    "setting": "string | null",
    "panels": [
      {
        "description": "string",
        "characters": [{ "characterId": "string", "action": "string", "expression": "string", "position": "string" }],
        "dialogue": [{ "characterId": "string", "text": "string", "bubbleType": "speech|thought|narration|whisper|shout|sfx" }],
        "shotType": "close_up|medium|long|...|null",
        "emotion": "string | null"
      }
    ]
  },
  "hook": "string — a brief hook for the next scene",
  "confidence": 0.8
}

Produce 3-6 panels. Match the style and tone of previous scenes.`

/**
 * Continue the script by generating the next scene.
 */
export async function continueScript(
  context: ScriptContext,
  model: Model,
  provider: Provider,
  style?: string
): Promise<ScriptContinuation> {
  logger.info('Continuing script', { title: context.title })

  const mockFallback: ScriptContinuation = {
    scene: {
      title: 'Continuation',
      setting: 'An unexpected location',
      panels: [
        {
          description: 'The protagonist arrives at a mysterious doorway, hesitating before entering.',
          characters: [{ characterId: context.characters[0]?.name ?? 'protagonist', action: 'hesitating' }],
          dialogue: [],
          shotType: 'medium',
          emotion: 'anticipation'
        }
      ]
    },
    hook: 'What lies behind the door?',
    confidence: 0.3
  }

  const styleHint = style ? ` Mimic the writing style of: ${style}.` : ''
  const userMessage = JSON.stringify({
    title: context.title,
    genre: context.genre,
    synopsis: context.synopsis,
    characters: context.characters.map((c) => c.name),
    previousSceneCount: context.previousScenes.length,
    lastSceneSummary:
      context.previousScenes.length > 0
        ? context.previousScenes[context.previousScenes.length - 1].panels.map((p) => p.description).join('; ')
        : 'None',
    instruction: `Write the next scene.${styleHint}`
  })

  const result = await callLLM<ScriptContinuation>(CONTINUATION_PROMPT, userMessage, model, provider, mockFallback)

  logger.info('Script continuation generated', { confidence: result.confidence })
  return result
}

// ---------------------------------------------------------------------------
// Dialogue optimization
// ---------------------------------------------------------------------------

const DIALOGUE_PROMPT = `You are a dialogue editor for comics. Rewrite the given dialogue lines to be more natural and in-character. Return ONLY raw JSON array (no markdown):

[
  { "characterId": "string", "text": "string", "bubbleType": "speech|thought|narration|whisper|shout|sfx" }
]

Keep the same number of lines. Preserve the core meaning but make speech more vivid and character-specific.`

/**
 * Optimize dialogue lines to be more natural and character-specific.
 */
export async function optimizeDialogue(
  lines: Dialogue[],
  characterProfile: CharacterProfile,
  model: Model,
  provider: Provider
): Promise<Dialogue[]> {
  logger.info('Optimizing dialogue', {
    character: characterProfile.name,
    lineCount: lines.length
  })

  const userMessage = JSON.stringify({
    character: characterProfile,
    originalLines: lines
  })

  const result = await callLLM<Dialogue[]>(DIALOGUE_PROMPT, userMessage, model, provider, lines)

  logger.info('Dialogue optimized', { lineCount: result.length })
  return result
}

// ---------------------------------------------------------------------------
// Plot twist
// ---------------------------------------------------------------------------

const TWIST_PROMPT = `You are a creative plot consultant. Given the story context, suggest 3 unexpected plot twists as JSON. Return ONLY raw JSON array (no markdown):

[
  {
    "title": "string — twist name",
    "description": "string — what happens",
    "impactLevel": "minor|moderate|major|earthquake",
    "affectedCharacters": ["string"],
    "setupHints": ["string — how to foreshadow this twist"]
  }
]

Make twists genuinely surprising but logically consistent with established story elements.`

/**
 * Suggest 3 unexpected plot twists.
 */
export async function suggestPlotTwist(
  context: ScriptContext,
  model: Model,
  provider: Provider
): Promise<PlotTwistSuggestion[]> {
  logger.info('Suggesting plot twists', { title: context.title })

  const mockFallback: PlotTwistSuggestion[] = [
    {
      title: 'Hidden Identity',
      description: 'A trusted ally is revealed to be working for the antagonist all along.',
      impactLevel: 'major',
      affectedCharacters: context.characters.slice(0, 2).map((c) => c.name),
      setupHints: ['Show the ally making secretive phone calls in earlier scenes']
    }
  ]

  const userMessage = JSON.stringify({
    title: context.title,
    genre: context.genre,
    synopsis: context.synopsis,
    characters: context.characters.map((c) => ({ name: c.name, personality: c.personality })),
    sceneSummaries: context.previousScenes.map((s) => s.panels.map((p) => p.description).join(' '))
  })

  const result = await callLLM<PlotTwistSuggestion[]>(TWIST_PROMPT, userMessage, model, provider, mockFallback)

  logger.info('Plot twists suggested', { count: result.length })
  return result
}

// ---------------------------------------------------------------------------
// Pacing analysis
// ---------------------------------------------------------------------------

/**
 * Analyze the pacing of the story across scenes.
 * Uses a heuristic-based approach (no LLM needed for this).
 */
export function analyzePacing(scenes: ScriptScene[]): PacingAnalysis {
  logger.info('Analyzing pacing', { sceneCount: scenes.length })

  const tensionCurve: number[] = []
  const actBreakdown: PacingAnalysis['actBreakdown'] = []

  const emotionIntensity: Record<string, number> = {
    calm: 2,
    neutral: 3,
    tense: 5,
    dramatic: 7,
    intense: 8,
    climactic: 10,
    peaceful: 1,
    mysterious: 4,
    action: 8,
    sad: 6,
    happy: 4,
    angry: 7,
    fear: 7,
    suspense: 6
  }

  for (let i = 0; i < scenes.length; i++) {
    const scene = scenes[i]
    let sceneTension = 5 // baseline

    for (const panel of scene.panels) {
      if (panel.emotion) {
        const normalized = panel.emotion.toLowerCase()
        sceneTension = Math.max(sceneTension, emotionIntensity[normalized] ?? 5)
      }
      // Dialogue density contributes to tension
      if (panel.dialogue.length > 3) sceneTension = Math.min(sceneTension + 1, 10)
      // More characters = more complexity
      if (panel.characters.length > 2) sceneTension = Math.min(sceneTension + 0.5, 10)
    }

    // Panel count affects pace
    const panelCount = scene.panels.length
    const paceLabel = panelCount <= 2 ? 'slow' : panelCount <= 4 ? 'balanced' : panelCount <= 6 ? 'fast' : 'very_fast'

    actBreakdown.push({
      actIndex: i,
      label: scene.title ?? `Scene ${i + 1}`,
      pace: paceLabel,
      suggestion:
        paceLabel === 'slow'
          ? 'Consider adding tension or cutting to keep engagement'
          : paceLabel === 'very_fast'
            ? 'May overwhelm readers — consider a breathing panel'
            : 'Good rhythm'
    })

    tensionCurve.push(Math.round(sceneTension * 10) / 10)
  }

  const avgTension = tensionCurve.reduce((a, b) => a + b, 0) / (tensionCurve.length || 1)
  const overallPace: PacingAnalysis['overallPace'] =
    avgTension < 2.5
      ? 'too_slow'
      : avgTension < 4
        ? 'slow'
        : avgTension < 6.5
          ? 'balanced'
          : avgTension < 8.5
            ? 'fast'
            : 'too_fast'

  const recommendation =
    overallPace === 'too_slow'
      ? 'The story needs more conflict or time pressure to engage readers.'
      : overallPace === 'too_fast'
        ? 'Slow down occasionally to let readers absorb key moments.'
        : 'The pacing feels well-balanced — maintain the current rhythm.'

  return { overallPace, actBreakdown, tensionCurve, recommendation }
}

// ---------------------------------------------------------------------------
// Character arc analysis
// ---------------------------------------------------------------------------

/**
 * Analyze a character's growth arc across scenes.
 */
export function analyzeCharacterArc(characterId: string, scenes: ScriptScene[]): CharacterArcAnalysis {
  logger.info('Analyzing character arc', { characterId, sceneCount: scenes.length })

  const journey: CharacterArcAnalysis['emotionalJourney'] = []
  let totalIntensity = 0
  let emotionalShifts = 0
  let lastEmotion = ''

  for (const scene of scenes) {
    for (const panel of scene.panels) {
      const charInPanel = panel.characters.find((c) => c.characterId === characterId)
      if (charInPanel && panel.emotion) {
        journey.push({
          scene: scene.title ?? 'untitled',
          emotion: panel.emotion,
          intensity: Math.min(panel.dialogue.length + 3, 10)
        })
        totalIntensity += Math.min(panel.dialogue.length + 3, 10)

        if (lastEmotion && lastEmotion !== panel.emotion) emotionalShifts++
        lastEmotion = panel.emotion
      }
    }
  }

  const appearances = journey.length
  const avgIntensity = appearances > 0 ? totalIntensity / appearances : 0
  const shiftRate = appearances > 1 ? emotionalShifts / (appearances - 1) : 0

  // Determine arc stage based on position in story
  const positionRatio = scenes.length > 0 ? appearances / scenes.length : 0
  const arcStage: CharacterArcAnalysis['arcStage'] =
    positionRatio < 0.2
      ? 'introduction'
      : positionRatio < 0.4
        ? 'rising'
        : positionRatio < 0.6
          ? 'climax'
          : positionRatio < 0.8
            ? 'falling'
            : appearances === 0
              ? 'flat'
              : 'resolution'

  const growthDirection: CharacterArcAnalysis['growthDirection'] =
    shiftRate > 0.6 ? 'complex' : avgIntensity > 6 ? 'positive' : avgIntensity > 3 ? 'neutral' : 'negative'

  const consistencyScore = Math.max(0, 1 - shiftRate * 0.3)

  const suggestions: string[] = []
  if (appearances === 0) {
    suggestions.push('This character has no emotional moments — consider giving them a defining scene.')
  }
  if (consistencyScore < 0.5) {
    suggestions.push("The character's emotional shifts feel erratic — smooth the transitions.")
  }
  if (arcStage === 'flat') {
    suggestions.push('The character lacks a growth arc — introduce a challenge or revelation.')
  }
  if (journey.length < 3) {
    suggestions.push('Too few emotional beats to establish a clear arc — add more scenes featuring this character.')
  }

  return {
    characterId,
    arcStage,
    growthDirection,
    emotionalJourney: journey,
    consistencyScore: Math.round(consistencyScore * 100) / 100,
    suggestions
  }
}
