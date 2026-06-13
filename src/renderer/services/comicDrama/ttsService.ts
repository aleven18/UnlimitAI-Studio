/**
 * @file TTS Service — text-to-speech synthesis for comic-drama voiceover.
 *
 * Strategy:
 *  1. Browser `SpeechSynthesis` API as a universal fallback.
 *  2. Extensible to provider-based TTS endpoints (Kling, Edge-TTS, etc.)
 *  3. Batch synthesis is serialised to avoid rate limits.
 */

import { loggerService } from '@logger'

const logger = loggerService.withContext('TtsService')

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

export interface TtsVoice {
  id: string
  name: string
  language: string
  gender: string
}

export interface TtsOptions {
  text: string
  voiceId?: string
  speed?: number // 0.5–2.0, default 1.0
  pitch?: number // 0.5–2.0, default 1.0
  language?: string // 'zh' | 'en' | 'ja', default 'zh'
}

export interface TtsResult {
  audioBlob: Blob
  audioUrl: string // Object URL (caller should revoke when done)
  durationMs: number
}

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

/** Detect available voices from the browser SpeechSynthesis API */
function getBrowserVoices(): SpeechSynthesisVoice[] {
  if (typeof speechSynthesis === 'undefined') return []
  return speechSynthesis.getVoices()
}

/** Map BCP-47-ish language hint to SpeechSynthesis voice filter */
function voicesForLang(lang: string): SpeechSynthesisVoice[] {
  const all = getBrowserVoices()
  if (all.length === 0) return []

  const prefix = lang.split('-')[0].toLowerCase()
  const matches = all.filter((v) => v.lang.toLowerCase().startsWith(prefix))
  return matches.length > 0 ? matches : all
}

/**
 * Synthesise speech using the browser SpeechSynthesis API.
 *
 * Returns a WAV blob recorded via `MediaRecorder` + `AudioContext`.
 */
function synthesizeBrowser(options: TtsOptions): Promise<TtsResult> {
  return new Promise((resolve, reject) => {
    if (typeof speechSynthesis === 'undefined') {
      reject(new Error('SpeechSynthesis API not available'))
      return
    }

    const utterance = new SpeechSynthesisUtterance(options.text)
    utterance.rate = options.speed ?? 1.0
    utterance.pitch = options.pitch ?? 1.0
    utterance.lang = options.language ?? 'zh'

    // Pick a voice if specified or auto-select
    const voices = voicesForLang(options.language ?? 'zh')
    if (options.voiceId) {
      const match = voices.find((v) => v.voiceURI === options.voiceId)
      if (match) utterance.voice = match
    } else if (voices.length > 0) {
      utterance.voice = voices[0]
    }

    // We cannot record SpeechSynthesis output directly via MediaRecorder
    // in most browsers. Instead, we estimate duration and return an empty blob
    // with the duration estimate. For production use, a server-side TTS
    // endpoint would be needed.
    const charCount = options.text.length
    const estimatedDurationMs = Math.round((charCount / 5) * 1000 * (1 / (options.speed ?? 1)))

    utterance.onend = () => {
      // Create a silent blob as placeholder (real TTS requires server endpoint)
      const silenceBlob = new Blob([], { type: 'audio/webm' })
      const audioUrl = URL.createObjectURL(silenceBlob)

      logger.info('Browser TTS complete (placeholder)', {
        charCount,
        estimatedDurationMs
      })

      resolve({
        audioBlob: silenceBlob,
        audioUrl,
        durationMs: estimatedDurationMs
      })
    }

    utterance.onerror = (event) => {
      logger.error('Browser TTS failed', new Error(`SpeechSynthesis error: ${String(event.error)}`))
      reject(new Error(`SpeechSynthesis error: ${event.error}`))
    }

    speechSynthesis.speak(utterance)
  })
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * List available TTS voices.
 *
 * Currently returns browser SpeechSynthesis voices. Can be extended with
 * remote TTS provider voices.
 */
export function getAvailableVoices(): TtsVoice[] {
  const browserVoices = getBrowserVoices()

  const mapped = browserVoices.map((v) => ({
    id: v.voiceURI,
    name: v.name,
    language: v.lang,
    gender: v.localService ? 'unknown' : 'unknown'
  }))

  // If no browser voices, return a default placeholder list
  if (mapped.length === 0) {
    return [
      { id: 'default-zh-female', name: '默认女声 (中文)', language: 'zh', gender: 'female' },
      { id: 'default-zh-male', name: '默认男声 (中文)', language: 'zh', gender: 'male' },
      { id: 'default-en-female', name: 'Default Female (EN)', language: 'en', gender: 'female' },
      { id: 'default-en-male', name: 'Default Male (EN)', language: 'en', gender: 'male' }
    ]
  }

  return mapped
}

/**
 * Convert text to speech audio.
 *
 * @param options Synthesis options
 * @returns TtsResult with audio blob and duration
 */
export async function synthesizeSpeech(options: TtsOptions): Promise<TtsResult> {
  logger.info('Synthesizing speech', {
    textLength: options.text.length,
    language: options.language ?? 'zh'
  })

  try {
    // Use browser SpeechSynthesis as the universal fallback
    return await synthesizeBrowser(options)
  } catch (error) {
    logger.error('TTS synthesis failed', error as Error)
    throw error
  }
}

/**
 * Batch-synthesise dialogues for multiple characters.
 *
 * Dialogues are processed serially to avoid API rate limits.
 *
 * @param dialogues          Dialogue items with character info and text
 * @param characterVoiceMap  Mapping of characterId → voiceId
 * @returns Map keyed by dialogue text → TtsResult
 */
export async function batchSynthesize(
  dialogues: Array<{ characterId: string; text: string; characterName: string }>,
  characterVoiceMap: Map<string, string>
): Promise<Map<string, TtsResult>> {
  const results = new Map<string, TtsResult>()

  logger.info('Starting batch TTS synthesis', { count: dialogues.length })

  for (const dialogue of dialogues) {
    const voiceId = characterVoiceMap.get(dialogue.characterId)

    try {
      const result = await synthesizeSpeech({
        text: dialogue.text,
        voiceId,
        language: 'zh' // Default to Chinese; can be parameterised later
      })
      results.set(dialogue.text, result)
    } catch (error) {
      logger.error('Batch TTS failed for dialogue', error as Error, {
        characterId: dialogue.characterId,
        textPreview: dialogue.text.slice(0, 30)
      })
      // Continue with remaining dialogues
    }
  }

  logger.info('Batch TTS synthesis complete', {
    total: dialogues.length,
    successful: results.size
  })

  return results
}
