/**
 * @file BGM Service — background-music management and audio mixing.
 *
 * Provides a preset BGM library and Web Audio API–based mixing of BGM with
 * voiceover audio. All processing happens client-side via OfflineAudioContext.
 */

import { loggerService } from '@logger'

const logger = loggerService.withContext('BgmService')

const FETCH_TIMEOUT_MS = 30_000

async function safeFetch(url: string, options?: RequestInit): Promise<Response> {
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS)
  try {
    return await fetch(url, { ...options, signal: controller.signal })
  } finally {
    clearTimeout(timeoutId)
  }
}

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

export interface BgmTrack {
  id: string
  name: string
  category: 'action' | 'romance' | 'horror' | 'comedy' | 'drama' | 'neutral'
  audioUrl: string
  durationSec: number
  volume: number // 0-1
}

export interface AudioMixOptions {
  bgmTrack: BgmTrack
  bgmVolume: number // 0-1
  voiceVolume: number // 0-1
  totalDurationSec: number
  fadeInSec?: number
  fadeOutSec?: number
}

// ---------------------------------------------------------------------------
// Preset BGM library (placeholder URLs)
// ---------------------------------------------------------------------------

const BGM_LIBRARY: BgmTrack[] = [
  {
    id: 'bgm-action-01',
    name: '热血战斗',
    category: 'action',
    audioUrl: '',
    durationSec: 120,
    volume: 0.6
  },
  {
    id: 'bgm-action-02',
    name: '激烈追逐',
    category: 'action',
    audioUrl: '',
    durationSec: 90,
    volume: 0.6
  },
  {
    id: 'bgm-romance-01',
    name: '甜蜜时光',
    category: 'romance',
    audioUrl: '',
    durationSec: 150,
    volume: 0.5
  },
  {
    id: 'bgm-romance-02',
    name: '思念',
    category: 'romance',
    audioUrl: '',
    durationSec: 120,
    volume: 0.5
  },
  {
    id: 'bgm-horror-01',
    name: '暗夜恐惧',
    category: 'horror',
    audioUrl: '',
    durationSec: 100,
    volume: 0.5
  },
  {
    id: 'bgm-comedy-01',
    name: '欢乐日常',
    category: 'comedy',
    audioUrl: '',
    durationSec: 90,
    volume: 0.6
  },
  {
    id: 'bgm-drama-01',
    name: '深情告白',
    category: 'drama',
    audioUrl: '',
    durationSec: 130,
    volume: 0.5
  },
  {
    id: 'bgm-drama-02',
    name: '离别之殇',
    category: 'drama',
    audioUrl: '',
    durationSec: 110,
    volume: 0.5
  },
  {
    id: 'bgm-neutral-01',
    name: '宁静午后',
    category: 'neutral',
    audioUrl: '',
    durationSec: 120,
    volume: 0.4
  },
  {
    id: 'bgm-neutral-02',
    name: '都市漫步',
    category: 'neutral',
    audioUrl: '',
    durationSec: 100,
    volume: 0.4
  }
]

// ---------------------------------------------------------------------------
// URL validation
// ---------------------------------------------------------------------------

function assertSafeUrl(url: string): void {
  const parsed = new URL(url)
  if (!['https:', 'http:'].includes(parsed.protocol)) {
    throw new Error(`Unsupported protocol: ${parsed.protocol}`)
  }
  if (
    parsed.hostname === 'localhost' ||
    parsed.hostname === '127.0.0.1' ||
    parsed.hostname.startsWith('192.168.') ||
    parsed.hostname.startsWith('10.') ||
    parsed.hostname.startsWith('172.')
  ) {
    throw new Error('Local/internal URLs not allowed')
  }
}

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

/**
 * Decode an audio Blob into an AudioBuffer using the given AudioContext.
 */
async function decodeBlob(ctx: BaseAudioContext, blob: Blob): Promise<AudioBuffer> {
  const arrayBuffer = await blob.arrayBuffer()
  return ctx.decodeAudioData(arrayBuffer)
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Return the built-in BGM library (placeholder data).
 */
export function getBgmLibrary(): BgmTrack[] {
  return BGM_LIBRARY
}

/**
 * Load an audio file from a URL and decode it into an AudioBuffer.
 */
export async function loadAudioBuffer(url: string): Promise<AudioBuffer> {
  assertSafeUrl(url)
  const ctx = new AudioContext()

  try {
    const response = await safeFetch(url)
    if (!response.ok) {
      throw new Error(`Failed to fetch audio: ${response.status} ${response.statusText}`)
    }
    const arrayBuffer = await response.arrayBuffer()
    const audioBuffer = await ctx.decodeAudioData(arrayBuffer)
    logger.info('Audio buffer loaded', { url, duration: audioBuffer.duration })
    return audioBuffer
  } finally {
    await ctx.close()
  }
}

/**
 * Mix BGM and voiceover into a single audio blob.
 *
 * Uses `OfflineAudioContext` to render the combined audio offline, then
 * encodes the result as a WAV blob.
 *
 * If `voiceBlob` is not provided, only the BGM (with fade) is returned.
 */
export async function mixAudio(options: AudioMixOptions, voiceBlob?: Blob): Promise<Blob> {
  const { bgmTrack, bgmVolume, voiceVolume, totalDurationSec, fadeInSec = 2, fadeOutSec = 2 } = options

  const sampleRate = 44100
  const totalSamples = Math.ceil(totalDurationSec * sampleRate)
  const channels = 2

  const offlineCtx = new OfflineAudioContext(channels, totalSamples, sampleRate)

  try {
    // --- Load and schedule BGM ---
    if (bgmTrack.audioUrl) {
      const bgmBuffer = await loadAudioBuffer(bgmTrack.audioUrl)
      const bgmSource = offlineCtx.createBufferSource()
      bgmSource.buffer = bgmBuffer
      bgmSource.loop = true // Loop BGM if shorter than total duration

      const bgmGain = offlineCtx.createGain()
      bgmGain.gain.value = bgmVolume * bgmTrack.volume

      // Apply fade-in / fade-out
      bgmGain.gain.setValueAtTime(0, 0)
      bgmGain.gain.linearRampToValueAtTime(bgmVolume * bgmTrack.volume, fadeInSec)
      bgmGain.gain.setValueAtTime(bgmVolume * bgmTrack.volume, totalDurationSec - fadeOutSec)
      bgmGain.gain.linearRampToValueAtTime(0, totalDurationSec)

      bgmSource.connect(bgmGain)
      bgmGain.connect(offlineCtx.destination)
      bgmSource.start(0)
      bgmSource.stop(totalDurationSec)
    }

    // --- Load and schedule voiceover ---
    if (voiceBlob) {
      const voiceBuffer = await decodeBlob(offlineCtx, voiceBlob)
      const voiceSource = offlineCtx.createBufferSource()
      voiceSource.buffer = voiceBuffer

      const voiceGain = offlineCtx.createGain()
      voiceGain.gain.value = voiceVolume

      voiceSource.connect(voiceGain)
      voiceGain.connect(offlineCtx.destination)
      voiceSource.start(0)
    }

    // --- Render offline ---
    const renderedBuffer = await offlineCtx.startRendering()

    logger.info('Audio mix rendered', {
      durationSec: totalDurationSec,
      hasBgm: !!bgmTrack.audioUrl,
      hasVoice: !!voiceBlob
    })

    // --- Encode to WAV ---
    return encodeWav(renderedBuffer)
  } catch (error) {
    logger.error('Audio mixing failed', error as Error)
    throw error
  }
}

// ---------------------------------------------------------------------------
// WAV encoding
// ---------------------------------------------------------------------------

/**
 * Encode an AudioBuffer as a 16-bit PCM WAV Blob.
 */
function encodeWav(buffer: AudioBuffer): Blob {
  const numChannels = buffer.numberOfChannels
  const sampleRate = buffer.sampleRate
  const length = buffer.length
  const bytesPerSample = 2
  const dataLength = length * numChannels * bytesPerSample
  const headerLength = 44
  const totalLength = headerLength + dataLength

  const arrayBuffer = new ArrayBuffer(totalLength)
  const view = new DataView(arrayBuffer)

  // RIFF header
  writeString(view, 0, 'RIFF')
  view.setUint32(4, totalLength - 8, true)
  writeString(view, 8, 'WAVE')

  // fmt chunk
  writeString(view, 12, 'fmt ')
  view.setUint32(16, 16, true) // chunk size
  view.setUint16(20, 1, true) // PCM format
  view.setUint16(22, numChannels, true)
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * numChannels * bytesPerSample, true)
  view.setUint16(32, numChannels * bytesPerSample, true)
  view.setUint16(34, bytesPerSample * 8, true)

  // data chunk
  writeString(view, 36, 'data')
  view.setUint32(40, dataLength, true)

  // Interleave channels and write samples
  const channels: Float32Array[] = []
  for (let c = 0; c < numChannels; c++) {
    channels.push(buffer.getChannelData(c))
  }

  let offset = headerLength
  for (let i = 0; i < length; i++) {
    for (let c = 0; c < numChannels; c++) {
      const sample = Math.max(-1, Math.min(1, channels[c][i]))
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true)
      offset += bytesPerSample
    }
  }

  return new Blob([arrayBuffer], { type: 'audio/wav' })
}

function writeString(view: DataView, offset: number, str: string): void {
  for (let i = 0; i < str.length; i++) {
    view.setUint8(offset + i, str.charCodeAt(i))
  }
}
