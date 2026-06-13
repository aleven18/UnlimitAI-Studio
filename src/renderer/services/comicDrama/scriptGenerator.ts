/**
 * @file Script Generator — uses LLM to produce a structured comic-drama script
 * from a user-provided idea or short text.
 */

import AiProvider, { type AiProviderConfig } from '@renderer/aiCore/AiProvider'
import type { Model, Provider } from '@renderer/types'
import { loggerService } from '@logger'
import { ScriptContentSchema, type ScriptContent } from '@shared/data/types/comicDrama'

const logger = loggerService.withContext('ScriptGenerator')

// ---------------------------------------------------------------------------
// System prompt that constrains LLM output to the expected JSON shape
// ---------------------------------------------------------------------------

const SYSTEM_PROMPT = `You are a professional comic-drama screenwriter. Given a user idea, produce a FULL script as JSON matching this schema (no markdown fences, raw JSON only):

{
  "title": "string — story title",
  "genre": "string | null — e.g. sci-fi, romance, thriller",
  "synopsis": "string | null — one-paragraph summary",
  "characters": [
    { "name": "string", "description": "string — visual appearance", "personality": "string | null", "features": ["string — distinctive visual keywords"] }
  ],
  "acts": [
    {
      "title": "string | null",
      "scenes": [
        {
          "title": "string | null",
          "setting": "string | null — location / time description",
          "panels": [
            {
              "description": "string — what happens in this panel",
              "characters": [
                { "characterId": "string — must match a character name", "action": "string | null", "expression": "string | null", "position": "string | null" }
              ],
              "dialogue": [
                { "characterId": "string", "text": "string", "bubbleType": "speech|thought|narration|whisper|shout|sfx" }
              ],
              "shotType": "extreme_close_up|close_up|medium_close_up|medium|medium_long|long|extreme_long|birds_eye|worms_eye|over_the_shoulder|dutch_angle|pov | null",
              "emotion": "string | null — overall mood of the panel"
            }
          ]
        }
      ]
    }
  ]
}

Rules:
- Produce at least 1 act with 1 scene and 2 panels.
- characterId values MUST match exactly one entry in characters[].name.
- bubbleType must be one of: speech, thought, narration, whisper, shout, sfx.
- shotType must be one of the listed values or null.
- Return ONLY the JSON object — no explanation, no markdown.`

/**
 * Generate a structured comic-drama script from a user idea.
 *
 * @param input   User's idea / premise (one sentence or short text)
 * @param model   The LLM model to call
 * @param provider The provider that hosts the model
 * @returns Parsed and validated {@link ScriptContent}
 * @throws Error when the LLM response cannot be parsed or validated
 */
export async function generateScript(input: string, model: Model, provider: Provider): Promise<ScriptContent> {
  const ai = new AiProvider(model, provider)

  const config: AiProviderConfig = {
    assistant: { id: '__comic_script__', name: 'ComicScriptWriter', prompt: '', type: 'comic', topics: [] },
    callType: 'comic-script',
    streamOutput: false,
    enableReasoning: false,
    isPromptToolUse: false,
    isSupportedToolUse: false,
    enableWebSearch: false,
    enableGenerateImage: false,
    enableUrlContext: false
  }

  try {
    logger.info('Generating script from user input', { inputLength: input.length })

    const { getText } = await ai.completions(
      model.id,
      {
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: input }
        ]
      },
      config
    )

    const raw = getText()

    logger.debug('LLM raw response received', { length: raw.length })

    // Strip possible markdown code fences
    const jsonStr = raw
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim()

    let parsed: unknown
    try {
      parsed = JSON.parse(jsonStr)
    } catch (parseErr) {
      logger.error('Failed to parse LLM response as JSON', parseErr as Error)
      throw new Error('LLM returned invalid JSON — could not parse script.')
    }

    const result = ScriptContentSchema.safeParse(parsed)
    if (!result.success) {
      logger.error('Script validation failed', result.error)
      throw new Error(`Script validation failed: ${result.error.issues.map((i) => i.message).join('; ')}`)
    }

    logger.info('Script generated successfully', { title: result.data.title, actCount: result.data.acts.length })
    return result.data
  } catch (error) {
    logger.error('Script generation failed', error as Error)
    throw error
  }
}
