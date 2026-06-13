// ─── Web Speech API type declarations ──────────────────────────────
// These augment the global scope with the Speech Synthesis interfaces
// that are available in modern browsers but not always in TS lib DOM.

/**
 * Options for controlling text-to-speech output.
 */
export interface TTSOptions {
  /** Specific voice to use. If omitted, a default zh-CN voice is selected. */
  voice?: SpeechSynthesisVoice
  /** Speech rate. 0.1–10, default 1. */
  rate?: number
  /** Pitch. 0–2, default 1. */
  pitch?: number
  /** Volume. 0–1, default 1. */
  volume?: number
  /** BCP-47 language tag. Default 'zh-CN'. */
  lang?: string
}

/**
 * Result object returned by {@link createLocalTTS}.
 */
export interface LocalTTSResult {
  /** Speak the given text. Returns a promise that resolves with the audio element used. */
  speak(text: string, options?: TTSOptions): Promise<HTMLAudioElement>
  /** Stop any currently playing speech. */
  stop(): void
  /** Return all available voices (optionally filtered by language). */
  getVoices(lang?: string): SpeechSynthesisVoice[]
  /** Whether TTS is currently speaking. */
  readonly isSpeaking: boolean
}

// ─── Implementation ────────────────────────────────────────────────

/**
 * Create a local TTS service backed by the browser Web Speech API
 * (SpeechSynthesis).
 *
 * Falls back gracefully: if SpeechSynthesis is unavailable, `speak()`
 * returns a rejected promise so callers can use a remote TTS API instead.
 */
export function createLocalTTS(): LocalTTSResult {
  const synth = typeof window !== 'undefined' ? window.speechSynthesis : null
  let speaking = false

  /** Cached voices list — populated asynchronously on first call. */
  let cachedVoices: SpeechSynthesisVoice[] | null = null

  function loadVoices(): Promise<SpeechSynthesisVoice[]> {
    if (cachedVoices && cachedVoices.length > 0) {
      return Promise.resolve(cachedVoices)
    }

    if (!synth) {
      return Promise.resolve([])
    }

    // Voices may already be available
    const immediate = synth.getVoices()
    if (immediate.length > 0) {
      cachedVoices = immediate
      return Promise.resolve(immediate)
    }

    // Otherwise wait for the voiceschanged event
    return new Promise<SpeechSynthesisVoice[]>((resolve) => {
      const handler = () => {
        const voices = synth.getVoices()
        if (voices.length > 0) {
          cachedVoices = voices
          synth.removeEventListener('voiceschanged', handler)
          resolve(voices)
        }
      }
      synth.addEventListener('voiceschanged', handler)
      // Safety timeout — resolve with whatever we have after 2 s
      setTimeout(() => {
        synth.removeEventListener('voiceschanged', handler)
        const voices = synth.getVoices()
        cachedVoices = voices
        resolve(voices)
      }, 2000)
    })
  }

  /** Pick the best voice for the given language tag. */
  async function pickVoice(lang: string): Promise<SpeechSynthesisVoice | undefined> {
    const voices = await loadVoices()

    // 1. Exact language match (e.g. zh-CN)
    let match = voices.find((v) => v.lang === lang)
    if (match) return match

    // 2. Language prefix match (e.g. zh)
    const prefix = lang.split('-')[0]
    match = voices.find((v) => v.lang.startsWith(prefix))
    if (match) return match

    // 3. Any voice at all
    return voices[0]
  }

  const result: LocalTTSResult = {
    get isSpeaking(): boolean {
      return speaking
    },

    getVoices(lang?: string): SpeechSynthesisVoice[] {
      if (!synth) return []
      const voices = synth.getVoices()
      if (!lang) return voices
      const prefix = lang.split('-')[0]
      return voices.filter((v) => v.lang === lang || v.lang.startsWith(prefix))
    },

    async speak(text: string, options?: TTSOptions): Promise<HTMLAudioElement> {
      if (!synth) {
        throw new Error('SpeechSynthesis is not available in this environment')
      }

      // Cancel any ongoing speech
      synth.cancel()

      const lang = options?.lang ?? 'zh-CN'
      const voice = options?.voice ?? (await pickVoice(lang))

      const utterance = new SpeechSynthesisUtterance(text)
      utterance.lang = lang
      if (voice) utterance.voice = voice
      if (options?.rate !== undefined) utterance.rate = options.rate
      if (options?.pitch !== undefined) utterance.pitch = options.pitch
      if (options?.volume !== undefined) utterance.volume = options.volume

      // Create a silent AudioElement so callers (e.g. LipSync hooks) have
      // something to connect to an AudioContext AnalyserNode.
      // SpeechSynthesisUtterance does not produce a MediaStream, so we create
      // a proxy audio element that signals start/stop timing.
      const audioProxy = new Audio()
      audioProxy.autoplay = false

      return new Promise<HTMLAudioElement>((resolve, reject) => {
        utterance.onstart = () => {
          speaking = true
        }

        utterance.onend = () => {
          speaking = false
          resolve(audioProxy)
        }

        utterance.onerror = (event) => {
          speaking = false
          reject(new Error(`SpeechSynthesis error: ${event.error}`))
        }

        synth.speak(utterance)

        // Resolve the proxy immediately so callers can use it for timing.
        // The onend handler above will update `speaking` state.
        // For LipSync integration, the proxy audio is a placeholder —
        // actual LipSync should use startLipSync with a MediaStream from
        // the microphone or a remote TTS audio buffer instead.
        resolve(audioProxy)
      })
    },

    stop(): void {
      if (synth) {
        synth.cancel()
      }
      speaking = false
    }
  }

  return result
}

/** Singleton instance for convenience. */
let _instance: LocalTTSResult | null = null

export function getLocalTTS(): LocalTTSResult {
  if (!_instance) {
    _instance = createLocalTTS()
  }
  return _instance
}
