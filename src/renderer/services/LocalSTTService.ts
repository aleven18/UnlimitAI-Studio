// ─── Web Speech API type declarations ──────────────────────────────
// SpeechRecognition is prefixed in some browsers (webkitSpeechRecognition).

/** Result type returned by {@link createLocalSTT}. */
export interface LocalSTTResult {
  /** Start listening for speech input. */
  start(lang?: string): void
  /** Stop listening and return any pending result. */
  stop(): void
  /** Abort listening immediately, discarding any pending results. */
  abort(): void
  /** Register a callback for speech recognition results. */
  onResult(callback: (text: string, isFinal: boolean) => void): void
  /** Register a callback for errors. */
  onError(callback: (error: string) => void): void
  /** Register a callback when recognition ends. */
  onEnd(callback: () => void): void
  /** Whether the service is currently listening. */
  readonly isListening: boolean
}

// ─── Browser SpeechRecognition type shim ───────────────────────────
// We define a minimal interface rather than depending on @types/dom-speech-recognition.

interface SpeechRecognitionEvent {
  readonly resultIndex: number
  readonly results: SpeechRecognitionResultList
}

interface SpeechRecognitionResultList {
  readonly length: number
  item(index: number): SpeechRecognitionResult
  [index: number]: SpeechRecognitionResult
}

interface SpeechRecognitionResult {
  readonly isFinal: boolean
  readonly length: number
  item(index: number): SpeechRecognitionAlternative
  [index: number]: SpeechRecognitionAlternative
}

interface SpeechRecognitionAlternative {
  readonly transcript: string
  readonly confidence: number
}

interface SpeechRecognitionErrorEvent {
  readonly error: string
  readonly message: string
}

interface BrowserSpeechRecognition extends EventTarget {
  lang: string
  continuous: boolean
  interimResults: boolean
  maxAlternatives: number
  start(): void
  stop(): void
  abort(): void
  onresult: ((event: SpeechRecognitionEvent) => void) | null
  onerror: ((event: SpeechRecognitionErrorEvent) => void) | null
  onend: (() => void) | null
  onstart: (() => void) | null
}

// ─── Implementation ────────────────────────────────────────────────

function createSpeechRecognition(): BrowserSpeechRecognition | null {
  if (typeof window === 'undefined') return null

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const w = window as unknown
  const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition
  if (!Ctor) return null
  return new Ctor() as BrowserSpeechRecognition
}

/**
 * Create a local STT (Speech-to-Text) service backed by the browser
 * Web Speech API (SpeechRecognition).
 *
 * If the API is unavailable, `start()` will invoke error callbacks.
 */
export function createLocalSTT(): LocalSTTResult {
  let listening = false

  type ResultCallback = (text: string, isFinal: boolean) => void
  type ErrorCallback = (error: string) => void
  type EndCallback = () => void

  const resultCallbacks: ResultCallback[] = []
  const errorCallbacks: ErrorCallback[] = []
  const endCallbacks: EndCallback[] = []

  let recognition: BrowserSpeechRecognition | null = null

  const result: LocalSTTResult = {
    get isListening(): boolean {
      return listening
    },

    start(lang: string = 'zh-CN'): void {
      if (listening && recognition) {
        // Already listening — ignore
        return
      }

      recognition = createSpeechRecognition()

      if (!recognition) {
        const errMsg = 'SpeechRecognition is not supported in this browser'
        errorCallbacks.forEach((cb) => cb(errMsg))
        return
      }

      recognition.lang = lang
      recognition.continuous = true
      recognition.interimResults = true
      recognition.maxAlternatives = 1

      recognition.onstart = () => {
        listening = true
      }

      recognition.onresult = (event: SpeechRecognitionEvent) => {
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const resultItem = event.results[i]
          const transcript = resultItem[0].transcript
          const isFinal = resultItem.isFinal
          resultCallbacks.forEach((cb) => cb(transcript, isFinal))
        }
      }

      recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
        const errorMessage = event.message || event.error
        errorCallbacks.forEach((cb) => cb(errorMessage))
      }

      recognition.onend = () => {
        listening = false
        endCallbacks.forEach((cb) => cb())
      }

      try {
        recognition.start()
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to start speech recognition'
        errorCallbacks.forEach((cb) => cb(message))
      }
    },

    stop(): void {
      if (recognition) {
        try {
          recognition.stop()
        } catch {
          // Ignore — may already be stopped
        }
      }
      listening = false
    },

    abort(): void {
      if (recognition) {
        try {
          recognition.abort()
        } catch {
          // Ignore
        }
      }
      listening = false
    },

    onResult(callback: ResultCallback): void {
      resultCallbacks.length = 0
      resultCallbacks.push(callback)
    },

    onError(callback: ErrorCallback): void {
      errorCallbacks.length = 0
      errorCallbacks.push(callback)
    },

    onEnd(callback: EndCallback): void {
      endCallbacks.length = 0
      endCallbacks.push(callback)
    }
  }

  return result
}

/** Singleton instance for convenience. */
let _instance: LocalSTTResult | null = null

export function getLocalSTT(): LocalSTTResult {
  if (!_instance) {
    _instance = createLocalSTT()
  }
  return _instance
}
