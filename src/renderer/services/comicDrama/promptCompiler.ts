/**
 * @file Prompt Compiler — compiles a StoryboardPanel + characters + style into
 * an image-generation prompt (and negative prompt) via pure string composition.
 *
 * No LLM call — deterministic compilation.
 */

import { loggerService } from '@logger'
import type { StoryboardPanel, CharacterProfile, ComicStylePreset } from '@shared/data/types/comicDrama'

const logger = loggerService.withContext('PromptCompiler')

/**
 * Compile a panel description, character profiles, and optional style preset
 * into a single image-generation prompt and a negative prompt.
 *
 * Compilation layers:
 * 1. **Core** — scene description + character actions + expressions + shot type
 * 2. **Character anchors** — visual feature keywords for each appearing character
 * 3. **Style guide** — stylePreset.stylePrompt + forbidden items as negation
 *
 * @param panel       The storyboard panel to render
 * @param characters  All character profiles (looked up by characterId)
 * @param stylePreset Optional style preset
 * @returns `{ prompt, negativePrompt }` ready for the image-generation API
 */
export function compilePrompt(
  panel: StoryboardPanel,
  characters: CharacterProfile[],
  stylePreset?: ComicStylePreset
): { prompt: string; negativePrompt: string } {
  try {
    const charMap = new Map(characters.map((c) => [c.name, c]))

    // --- Layer 1: core description ---
    const parts: string[] = []

    // Shot type prefix
    if (panel.shotType) {
      parts.push(shotTypeLabel(panel.shotType))
    }

    // Scene description
    parts.push(panel.sceneDescription)

    // Character details
    for (const pc of panel.characters) {
      const profile = charMap.get(pc.characterId)
      if (!profile) {
        logger.warn('Unknown character in panel, skipping anchor', { characterId: pc.characterId })
        continue
      }

      const charParts: string[] = [profile.name]
      if (profile.description) charParts.push(profile.description)
      if (pc.action) charParts.push(pc.action)
      if (pc.expression) charParts.push(`expression: ${pc.expression}`)
      if (pc.position) charParts.push(`position: ${pc.position}`)

      parts.push(charParts.join(', '))
    }

    // Emotion / mood
    if (panel.emotion) {
      parts.push(`mood: ${panel.emotion}`)
    }

    // --- Layer 2: character feature anchors ---
    const featureAnchors: string[] = []
    for (const pc of panel.characters) {
      const profile = charMap.get(pc.characterId)
      if (profile && profile.features.length > 0) {
        featureAnchors.push(...profile.features)
      }
    }
    if (featureAnchors.length > 0) {
      parts.push(featureAnchors.join(', '))
    }

    // --- Layer 3: style guide ---
    if (stylePreset) {
      if (stylePreset.stylePrompt) {
        parts.push(stylePreset.stylePrompt)
      }
    }

    const prompt = parts.join(', ')

    // --- Negative prompt ---
    const negParts: string[] = [
      'lowres, bad anatomy, bad hands, text, error, missing fingers, extra digit, fewer digits, cropped, worst quality, low quality, jpeg artifacts'
    ]

    if (stylePreset) {
      if (stylePreset.negativePrompt) {
        negParts.push(stylePreset.negativePrompt)
      }
      if (stylePreset.forbiddenJson && stylePreset.forbiddenJson.length > 0) {
        negParts.push(...stylePreset.forbiddenJson)
      }
    }

    const negativePrompt = negParts.join(', ')

    logger.debug('Prompt compiled', { sequence: panel.sequence, promptLength: prompt.length })
    return { prompt, negativePrompt }
  } catch (error) {
    logger.error('Prompt compilation failed', error as Error)
    throw error
  }
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Map machine shot-type enum values to human-readable prompt labels */
const SHOT_TYPE_LABELS: Record<string, string> = {
  extreme_close_up: 'extreme close-up shot',
  close_up: 'close-up shot',
  medium_close_up: 'medium close-up shot',
  medium: 'medium shot',
  medium_long: 'medium long shot',
  long: 'long shot',
  extreme_long: 'extreme long shot',
  birds_eye: "bird's-eye view",
  worms_eye: "worm's-eye view",
  over_the_shoulder: 'over-the-shoulder shot',
  dutch_angle: 'dutch angle shot',
  pov: 'POV shot'
}

function shotTypeLabel(shotType: string): string {
  return SHOT_TYPE_LABELS[shotType] ?? shotType
}
