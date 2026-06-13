import { useFrame } from '@react-three/fiber'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { VRM } from '@pixiv/three-vrm'

// ─── Types ────────────────────────────────────────────────────────

/** Audio source accepted by the hook. */
export type AudioSource = HTMLAudioElement | MediaStream

/** Result returned by {@link useVRMLipSync}. */
export interface LipSyncResult {
  /** The Web Audio `AnalyserNode` driving the frequency analysis. `null` until `startLipSync` is called. */
  analyser: AnalyserNode | null
  /** Begin lip-sync from an `HTMLAudioElement` or `MediaStream`. */
  startLipSync: (source: AudioSource) => void
  /** Stop lip-sync and release all audio resources. */
  stopLipSync: () => void
  /** Whether the hook is currently analysing audio and driving blend shapes. */
  isActive: boolean
}

// ─── Constants ────────────────────────────────────────────────────

/** FFT size — 128 gives 64 frequency bins, enough for vowel mapping. */
const FFT_SIZE = 128
/** Number of frequency bins = FFT_SIZE / 2. */
const BIN_COUNT = FFT_SIZE / 2

// Frequency-bin ranges for vowel extraction.
const BINS_LOW_START = 0
const BINS_LOW_END = 10 // exclusive → bins 0‥9
const BINS_MID_START = 10
const BINS_MID_END = 30 // bins 10‥29
const BINS_HIGH_START = 30
const BINS_HIGH_END = 60 // bins 30‥59

// Smoothing factor for exponential moving average (0 = no smoothing, 1 = frozen).
const EMA_SMOOTHING = 0.6

// VRM 1.0 expression names for mouth shapes.
const EXPR_AA = 'aa' // open mouth  (low frequencies)
const EXPR_OU = 'ou' // round mouth  (mid frequencies)
const EXPR_IH = 'ih' // wide mouth   (high frequencies)
const EXPR_EE = 'ee' // additional – driven from mid-high crossover
const EXPR_OH = 'oh' // additional – driven from low-mid crossover

// ─── Internal helpers ─────────────────────────────────────────────

/**
 * Compute the average amplitude over a range of frequency bins.
 * `dataArray` values are 0‥255 (unsigned byte).
 */
function averageBins(dataArray: Uint8Array, start: number, end: number): number {
  const clampedEnd = Math.min(end, dataArray.length)
  if (start >= clampedEnd) return 0
  let sum = 0
  for (let i = start; i < clampedEnd; i++) {
    sum += dataArray[i]
  }
  return sum / (clampedEnd - start)
}

/** Normalise a 0‥255 average into a 0‥1 weight, clamped. */
function toWeight(avg: number): number {
  return Math.max(0, Math.min(1, avg / 255))
}

/**
 * Exponential moving average – smooths rapid spikes in the weight signal.
 * `prev` is the previous EMA value, `current` is the new raw value.
 */
function ema(prev: number, current: number, smoothing: number): number {
  return prev * smoothing + current * (1 - smoothing)
}

// ─── Hook ─────────────────────────────────────────────────────────

/**
 * React hook that analyses an audio source in real-time and maps frequency
 * bands to VRM mouth blend shapes (lip-sync).
 *
 * **Must be used inside a `<Canvas>` component** (because it calls `useFrame`).
 *
 * @param vrm - The loaded VRM instance. Pass `null` while loading; the hook
 *   will gracefully no-op until a valid VRM is provided.
 *
 * @example
 * ```tsx
 * function AvatarLipSync({ vrm }: { vrm: VRM | null }) {
 *   const { startLipSync, stopLipSync, isActive } = useVRMLipSync(vrm)
 *
 *   const handlePlay = useCallback(() => {
 *     startLipSync(audioElement)
 *   }, [startLipSync])
 *
 *   return (
 *     <div>
 *       <button onClick={handlePlay}>Play</button>
 *       <button onClick={stopLipSync}>Stop</button>
 *       {isActive && <span>Lip-sync active</span>}
 *     </div>
 *   )
 * }
 * ```
 */
export function useVRMLipSync(vrm: VRM | null): LipSyncResult {
  // ── Refs for audio resources (not reactive – only used inside useFrame) ──
  const audioContextRef = useRef<AudioContext | null>(null)
  const analyserRef = useRef<AnalyserNode | null>(null)
  const sourceNodeRef = useRef<MediaElementAudioSourceNode | MediaStreamAudioSourceNode | null>(null)
  const mediaStreamRef = useRef<MediaStream | null>(null)
  const dataArrayRef = useRef<Uint8Array>(new Uint8Array(BIN_COUNT))

  // EMA-smoothed weights so the mouth doesn't flicker.
  const smoothedRef = useRef({
    aa: 0,
    ou: 0,
    ih: 0,
    ee: 0,
    oh: 0
  })

  // ── Reactive state for consumers ──
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null)
  const [isActive, setIsActive] = useState(false)

  // Stable VRM ref for useFrame (avoids re-subscribing on every vrm change).
  const vrmRef = useRef<VRM | null>(vrm)
  useEffect(() => {
    vrmRef.current = vrm
  }, [vrm])

  // ── Cleanup helper ──
  const cleanup = useCallback(() => {
    // Disconnect source node
    if (sourceNodeRef.current) {
      try {
        sourceNodeRef.current.disconnect()
      } catch {
        // Already disconnected – ignore.
      }
      sourceNodeRef.current = null
    }

    // Stop any MediaStream tracks we own (microphone streams).
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop())
      mediaStreamRef.current = null
    }

    // Close the AudioContext
    if (audioContextRef.current) {
      try {
        void audioContextRef.current.close()
      } catch {
        // May already be closed.
      }
      audioContextRef.current = null
    }

    analyserRef.current = null
    setAnalyser(null)
    setIsActive(false)

    // Reset mouth blend shapes to zero on the VRM (if still alive).
    const mgr = vrmRef.current?.expressionManager
    if (mgr) {
      mgr.setValue(EXPR_AA, 0)
      mgr.setValue(EXPR_OU, 0)
      mgr.setValue(EXPR_IH, 0)
      mgr.setValue(EXPR_EE, 0)
      mgr.setValue(EXPR_OH, 0)
    }

    // Reset smoothed values.
    smoothedRef.current = { aa: 0, ou: 0, ih: 0, ee: 0, oh: 0 }
  }, [])

  // ── startLipSync ──
  const startLipSync = useCallback(
    (source: AudioSource) => {
      // Tear down any previous session first.
      cleanup()

      // Create AudioContext (resume if suspended – required by autoplay policy).
      const ctx = new AudioContext()
      if (ctx.state === 'suspended') {
        void ctx.resume()
      }
      audioContextRef.current = ctx

      // Create analyser node.
      const node = ctx.createAnalyser()
      node.fftSize = FFT_SIZE
      node.smoothingTimeConstant = 0.4 // slight internal smoothing on top of our EMA
      analyserRef.current = node

      // Connect the source.
      if (source instanceof HTMLAudioElement) {
        // MediaElementAudioSourceNode – one source per element.
        const sourceNode = ctx.createMediaElementSource(source)
        sourceNode.connect(node)
        node.connect(ctx.destination) // pass-through so the audio still plays out loud
        sourceNodeRef.current = sourceNode
      } else {
        // MediaStream (e.g. microphone from getUserMedia).
        const sourceNode = ctx.createMediaStreamSource(source)
        sourceNode.connect(node)
        // Do NOT connect to destination – would cause feedback.
        sourceNodeRef.current = sourceNode
        mediaStreamRef.current = source
      }

      // Allocate the frequency data array.
      dataArrayRef.current = new Uint8Array(node.frequencyBinCount)

      setAnalyser(node)
      setIsActive(true)
    },
    [cleanup]
  )

  // ── stopLipSync ──
  const stopLipSync = useCallback(() => {
    cleanup()
  }, [cleanup])

  // ── Per-frame update: analyse frequency → drive VRM expressions ──
  useFrame(() => {
    const analyserNode = analyserRef.current
    const mgr = vrmRef.current?.expressionManager
    if (!analyserNode || !mgr) return

    const data = dataArrayRef.current as Uint8Array<ArrayBuffer>
    analyserNode.getByteFrequencyData(data)

    // Raw weights from frequency bands.
    const rawLow = toWeight(averageBins(data, BINS_LOW_START, BINS_LOW_END))
    const rawMid = toWeight(averageBins(data, BINS_MID_START, BINS_MID_END))
    const rawHigh = toWeight(averageBins(data, BINS_HIGH_START, BINS_HIGH_END))

    // Derive additional mouth shapes from band crossovers.
    const rawLowMid = toWeight(averageBins(data, BINS_LOW_START, BINS_MID_END)) // broad low-mid
    const rawMidHigh = toWeight(averageBins(data, BINS_MID_START, BINS_HIGH_END)) // broad mid-high

    // Apply EMA smoothing.
    const s = smoothedRef.current
    s.aa = ema(s.aa, rawLow, EMA_SMOOTHING)
    s.ou = ema(s.ou, rawMid, EMA_SMOOTHING)
    s.ih = ema(s.ih, rawHigh, EMA_SMOOTHING)
    s.ee = ema(s.ee, rawMidHigh, EMA_SMOOTHING)
    s.oh = ema(s.oh, rawLowMid, EMA_SMOOTHING)

    // Push to VRM expression manager.
    mgr.setValue(EXPR_AA, s.aa)
    mgr.setValue(EXPR_OU, s.ou)
    mgr.setValue(EXPR_IH, s.ih)
    mgr.setValue(EXPR_EE, s.ee)
    mgr.setValue(EXPR_OH, s.oh)
  })

  // ── Cleanup on unmount ──
  useEffect(() => {
    return () => {
      cleanup()
    }
  }, [cleanup])

  return { analyser, startLipSync, stopLipSync, isActive }
}
