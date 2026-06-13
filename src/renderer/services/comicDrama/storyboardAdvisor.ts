/**
 * @file Storyboard Advisor — AI-powered scene composition recommendations.
 *
 * Uses LLM to analyze script scenes and suggest camera angles, composition
 * rules, lighting schemes, color moods, and pacing for comic-drama panels.
 */

import AiProvider, { type AiProviderConfig } from '@renderer/aiCore/AiProvider'
import type { Model, Provider } from '@renderer/types'
import * as z from 'zod'
import { loggerService } from '@logger'
import type { ScriptScene } from '@shared/data/types/comicDrama'

const logger = loggerService.withContext('StoryboardAdvisor')

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

export type CameraAngle =
  | 'extreme_close_up'
  | 'close_up'
  | 'medium_close_up'
  | 'medium'
  | 'medium_long'
  | 'long'
  | 'extreme_long'
  | 'birds_eye'
  | 'worms_eye'
  | 'over_the_shoulder'
  | 'dutch_angle'
  | 'pov'

export type CompositionRule =
  | 'rule_of_thirds'
  | 'symmetry'
  | 'diagonal'
  | 'framing'
  | 'leading_lines'
  | 'golden_ratio'
  | 'center'

export type LightingScheme = 'frontal' | 'side' | 'backlight' | 'top' | 'bottom' | 'rembrandt' | 'rim' | 'natural'

export type ColorMood =
  | 'warm_tension'
  | 'cold_melancholy'
  | 'high_sat_passion'
  | 'low_sat_horror'
  | 'pastel_soft'
  | 'monochrome'
  | 'neon_cyber'
  | 'golden_nostalgia'

export type PacingAdvice = 'dense_small_panels' | 'full_page_splash' | 'balanced_medium' | 'spread_epic'

export interface SceneAdvice {
  sceneId: string
  cameraAngle: { primary: CameraAngle; reason: string }
  composition: { primary: CompositionRule; reason: string }
  lighting: { primary: LightingScheme; reason: string }
  colorMood: { primary: ColorMood; reason: string }
  pacing: { primary: PacingAdvice; reason: string }
  alternativeAngles: CameraAngle[]
  tips: string[]
}

// ---------------------------------------------------------------------------
// LLM system prompt
// ---------------------------------------------------------------------------

const ADVISOR_SYSTEM_PROMPT = `You are a professional comic storyboard advisor. Given a scene description, provide detailed cinematography recommendations as JSON.

Return ONLY raw JSON (no markdown fences) matching this exact shape:
{
  "cameraAngle": { "primary": "<CameraAngle>", "reason": "<string>" },
  "composition": { "primary": "<CompositionRule>", "reason": "<string>" },
  "lighting": { "primary": "<LightingScheme>", "reason": "<string>" },
  "colorMood": { "primary": "<ColorMood>", "reason": "<string>" },
  "pacing": { "primary": "<PacingAdvice>", "reason": "<string>" },
  "alternativeAngles": ["<CameraAngle>", ...],
  "tips": ["<string>", ...]
}

Valid enum values:
- CameraAngle: extreme_close_up, close_up, medium_close_up, medium, medium_long, long, extreme_long, birds_eye, worms_eye, over_the_shoulder, dutch_angle, pov
- CompositionRule: rule_of_thirds, symmetry, diagonal, framing, leading_lines, golden_ratio, center
- LightingScheme: frontal, side, backlight, top, bottom, rembrandt, rim, natural
- ColorMood: warm_tension, cold_melancholy, high_sat_passion, low_sat_horror, pastel_soft, monochrome, neon_cyber, golden_nostalgia
- PacingAdvice: dense_small_panels, full_page_splash, balanced_medium, spread_epic

Rules:
- Give 2-3 alternativeAngles.
- Give 3-5 practical tips.
- Keep reasons concise (one sentence each).
- Return ONLY the JSON object.`

// ---------------------------------------------------------------------------
// Mock fallback
// ---------------------------------------------------------------------------

function mockSceneAdvice(scene: ScriptScene): SceneAdvice {
  const desc = scene.panels.map((p) => p.description).join(' ')
  const isAction = /fight|chase|run|battle|attack|explode/i.test(desc)
  const isEmotional = /cry|love|sad|hug|heart|confess/i.test(desc)

  return {
    sceneId: scene.title ?? 'untitled',
    cameraAngle: {
      primary: isAction ? 'dutch_angle' : isEmotional ? 'close_up' : 'medium',
      reason: isAction
        ? 'Dutch angle adds dynamic tension to action sequences'
        : isEmotional
          ? 'Close-up captures subtle emotional expressions'
          : 'Medium shot establishes spatial relationships'
    },
    composition: {
      primary: isAction ? 'diagonal' : isEmotional ? 'center' : 'rule_of_thirds',
      reason: isAction
        ? 'Diagonal lines amplify movement and energy'
        : isEmotional
          ? 'Centering draws focus to the character'
          : 'Rule of thirds creates balanced visual flow'
    },
    lighting: {
      primary: isAction ? 'rim' : isEmotional ? 'rembrandt' : 'natural',
      reason: isAction
        ? 'Rim lighting highlights silhouettes in motion'
        : isEmotional
          ? 'Rembrandt lighting adds dramatic depth to faces'
          : 'Natural lighting suits everyday scenes'
    },
    colorMood: {
      primary: isAction ? 'high_sat_passion' : isEmotional ? 'cold_melancholy' : 'pastel_soft',
      reason: isAction
        ? 'High saturation conveys intensity and urgency'
        : isEmotional
          ? 'Cool tones reinforce emotional weight'
          : 'Pastels maintain a gentle, approachable mood'
    },
    pacing: {
      primary: isAction ? 'dense_small_panels' : isEmotional ? 'full_page_splash' : 'balanced_medium',
      reason: isAction
        ? 'Multiple small panels create fast reading rhythm'
        : isEmotional
          ? 'A full-page spread lets the emotional moment breathe'
          : 'Balanced panels maintain steady narrative flow'
    },
    alternativeAngles: isAction
      ? ['worms_eye', 'extreme_close_up']
      : isEmotional
        ? ['medium_close_up', 'extreme_close_up']
        : ['long', 'over_the_shoulder'],
    tips: isAction
      ? [
          'Use speed lines radiating from impact points',
          'Alternate panel sizes to create rhythmic tension',
          'Overlap panel borders for a sense of chaos'
        ]
      : isEmotional
        ? [
            'Leave negative space around the character to convey isolation',
            'Use soft gradients in the background to mirror mood',
            'Consider a silent panel with no dialogue for impact'
          ]
        : [
            'Establish the setting clearly in the first panel',
            'Use consistent panel grid for easy reading flow',
            'Add environmental details to ground the scene'
          ]
  }
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Analyze a single scene and return composition advice.
 * Falls back to heuristic mock when no LLM is available.
 */
export async function analyzeScene(scene: ScriptScene, model?: Model, provider?: Provider): Promise<SceneAdvice> {
  const sceneId = scene.title ?? 'untitled'

  if (!model || !provider) {
    logger.info('No model/provider configured, using heuristic mock', { sceneId })
    return mockSceneAdvice(scene)
  }

  try {
    logger.info('Analyzing scene via LLM', { sceneId })

    const ai = new AiProvider(model, provider)
    const config: AiProviderConfig = {
      assistant: {
        id: '__storyboard_advisor__',
        name: 'StoryboardAdvisor',
        prompt: '',
        type: 'comic',
        topics: []
      },
      callType: 'comic-advisor',
      streamOutput: false,
      enableReasoning: false,
      isPromptToolUse: false,
      isSupportedToolUse: false,
      enableWebSearch: false,
      enableGenerateImage: false,
      enableUrlContext: false
    }

    const sceneDescription = JSON.stringify({
      title: scene.title,
      setting: scene.setting,
      panelCount: scene.panels.length,
      panelSummaries: scene.panels.map((p) => ({
        description: p.description,
        characters: p.characters.map((c) => c.characterId),
        emotion: p.emotion
      }))
    })

    const { getText } = await ai.completions(
      model.id,
      {
        messages: [
          { role: 'system', content: ADVISOR_SYSTEM_PROMPT },
          { role: 'user', content: sceneDescription }
        ]
      },
      config
    )

    const raw = getText()
    const jsonStr = raw
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim()

    const CameraAngleSchema = z.enum([
      'extreme_close_up',
      'close_up',
      'medium_close_up',
      'medium',
      'medium_long',
      'long',
      'extreme_long',
      'birds_eye',
      'worms_eye',
      'over_the_shoulder',
      'dutch_angle',
      'pov'
    ])

    const CompositionRuleSchema = z.enum([
      'rule_of_thirds',
      'symmetry',
      'diagonal',
      'framing',
      'leading_lines',
      'golden_ratio',
      'center'
    ])

    const LightingSchemeSchema = z.enum([
      'frontal',
      'side',
      'backlight',
      'top',
      'bottom',
      'rembrandt',
      'rim',
      'natural'
    ])

    const ColorMoodSchema = z.enum([
      'warm_tension',
      'cold_melancholy',
      'high_sat_passion',
      'low_sat_horror',
      'pastel_soft',
      'monochrome',
      'neon_cyber',
      'golden_nostalgia'
    ])

    const PacingAdviceSchema = z.enum(['dense_small_panels', 'full_page_splash', 'balanced_medium', 'spread_epic'])

    const LlmAdviceSchema = z.object({
      cameraAngle: z.object({ primary: CameraAngleSchema, reason: z.string() }),
      composition: z.object({ primary: CompositionRuleSchema, reason: z.string() }),
      lighting: z.object({ primary: LightingSchemeSchema, reason: z.string() }),
      colorMood: z.object({ primary: ColorMoodSchema, reason: z.string() }),
      pacing: z.object({ primary: PacingAdviceSchema, reason: z.string() }),
      alternativeAngles: z.array(CameraAngleSchema),
      tips: z.array(z.string())
    })

    const parsed = LlmAdviceSchema.parse(JSON.parse(jsonStr))

    logger.info('LLM scene advice received', { sceneId })

    return {
      sceneId,
      cameraAngle: parsed.cameraAngle,
      composition: parsed.composition,
      lighting: parsed.lighting,
      colorMood: parsed.colorMood,
      pacing: parsed.pacing,
      alternativeAngles: parsed.alternativeAngles ?? [],
      tips: parsed.tips ?? []
    }
  } catch (error) {
    logger.warn('LLM analysis failed, falling back to mock', error as Error, { sceneId })
    return mockSceneAdvice(scene)
  }
}

/**
 * Batch-analyze all scenes in a project's script.
 * Returns a Map keyed by scene title.
 */
export async function batchAdviseProject(
  scenes: ScriptScene[],
  model?: Model,
  provider?: Provider
): Promise<Map<string, SceneAdvice>> {
  const results = new Map<string, SceneAdvice>()

  logger.info('Batch-advising project scenes', { sceneCount: scenes.length })

  for (const scene of scenes) {
    const advice = await analyzeScene(scene, model, provider)
    results.set(advice.sceneId, advice)
  }

  logger.info('Batch advice complete', { advised: results.size })
  return results
}
