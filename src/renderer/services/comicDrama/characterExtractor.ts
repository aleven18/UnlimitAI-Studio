/**
 * @file Character Extractor — uses LLM to extract enriched character profiles
 * from a ScriptContent (inferring appearance, personality, visual features).
 */

import AiProvider, { type AiProviderConfig } from '@renderer/aiCore/AiProvider'
import type { Model, Provider } from '@renderer/types'
import { loggerService } from '@logger'
import { CharacterProfileSchema, type CharacterProfile, type ScriptContent } from '@shared/data/types/comicDrama'

const logger = loggerService.withContext('CharacterExtractor')

// ---------------------------------------------------------------------------
// System prompt
// ---------------------------------------------------------------------------

const SYSTEM_PROMPT = `You are an expert character designer for comics. Given a script JSON, extract every character into a detailed profile.

Return a JSON array — no markdown fences. Each element:
{
  "name": "string — character name as used in the script",
  "description": "string — detailed visual appearance (hair, build, clothing, age, etc.) inferred from context",
  "personality": "string | null — personality traits",
  "features": ["string — 3-8 distinctive visual keywords useful for AI image generation, e.g. 'long silver hair', 'red cloak', 'scar on left cheek'"]
}

Rules:
- Extract ALL characters mentioned in the script.
- Infer visual details from dialogue, actions, and setting clues even if not explicitly stated.
- features should be concise comma-free keywords suitable as image-generation tags.
- Return ONLY the JSON array.`

/**
 * Extract enriched character profiles from a script using an LLM.
 *
 * @param script   The structured script
 * @param model    LLM model to use
 * @param provider Provider hosting the model
 * @returns Array of validated {@link CharacterProfile}
 */
export async function extractCharacters(
  script: ScriptContent,
  model: Model,
  provider: Provider
): Promise<CharacterProfile[]> {
  // If the script already carries character data, use it as a base hint
  const existingHint =
    script.characters.length > 0
      ? `\n\nThe script already lists these characters (enrich them further):\n${JSON.stringify(script.characters, null, 2)}`
      : ''

  const ai = new AiProvider(model, provider)

  const config: AiProviderConfig = {
    assistant: { id: '__comic_chars__', name: 'ComicCharExtractor', prompt: '', type: 'comic', topics: [] },
    callType: 'comic-chars',
    streamOutput: false,
    enableReasoning: false,
    isPromptToolUse: false,
    isSupportedToolUse: false,
    enableWebSearch: false,
    enableGenerateImage: false,
    enableUrlContext: false
  }

  try {
    logger.info('Extracting characters from script', { title: script.title })

    const { getText } = await ai.completions(
      model.id,
      {
        messages: [
          { role: 'system', content: SYSTEM_PROMPT + existingHint },
          { role: 'user', content: JSON.stringify(script) }
        ]
      },
      config
    )

    const raw = getText()
    logger.debug('Character extraction LLM response', { length: raw.length })

    const jsonStr = raw
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim()

    let parsed: unknown
    try {
      parsed = JSON.parse(jsonStr)
    } catch (parseErr) {
      logger.error('Failed to parse character extraction response as JSON', parseErr as Error)
      throw new Error('LLM returned invalid JSON — could not parse character list.')
    }

    if (!Array.isArray(parsed)) {
      throw new Error('LLM did not return a JSON array for character extraction.')
    }

    const characters: CharacterProfile[] = []
    for (const item of parsed) {
      const result = CharacterProfileSchema.safeParse(item)
      if (!result.success) {
        logger.warn('Skipping invalid character entry', { error: result.error.issues, item })
        continue
      }
      characters.push(result.data)
    }

    logger.info('Characters extracted', { count: characters.length })
    return characters
  } catch (error) {
    logger.error('Character extraction failed', error as Error)
    throw error
  }
}
