/**
 * @file Voice Cast Manager — TTS voice-profile management for comic-drama.
 *
 * Manages voice profiles, character-to-voice binding, dubbing script
 * generation from dialogues, and ambient/action sound-effect presets.
 */

import { loggerService } from '@logger'

const logger = loggerService.withContext('VoiceCastManager')

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

export type VoiceEmotion = 'neutral' | 'happy' | 'sad' | 'angry' | 'whisper' | 'shout'

export interface VoiceParams {
  id?: string
  name: string
  pitch: number // -12 to 12
  speed: number // 0.5 to 2.0
  volume: number // 0 to 1
  emotion: VoiceEmotion
  tags: string[] // e.g. 'warm', 'cold', 'magnetic', 'cute', 'mature', 'boy', 'girl', 'elderly'
}

export interface VoiceProfile extends VoiceParams {
  id: string
  createdAt: number
}

export interface DubbingLine {
  characterId: string
  characterName: string
  text: string
  emotion: VoiceEmotion
  speed: number
  pauseBefore: number // ms
  pauseAfter: number // ms
}

export interface DubbingScript {
  lines: DubbingLine[]
  totalDuration: number // estimated ms
  characterIds: string[]
}

export interface DialogueLine {
  characterId: string
  text: string
  emotion?: string
}

export interface Character {
  id: string
  name: string
  voiceId?: string
}

export interface AmbientPreset {
  id: string
  name: string
  category: string
  volume: number
  loop: boolean
  fadeIn: number // seconds
  fadeOut: number // seconds
}

export interface ActionSoundPreset {
  id: string
  name: string
  volume: number
  category: string
}

// ---------------------------------------------------------------------------
// Voice-profile store
// ---------------------------------------------------------------------------

const voices = new Map<string, VoiceProfile>()

export function createVoiceProfile(params: VoiceParams): VoiceProfile {
  const id = params.id ?? `voice-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
  const profile: VoiceProfile = {
    ...params,
    id,
    pitch: Math.max(-12, Math.min(12, params.pitch)),
    speed: Math.max(0.5, Math.min(2.0, params.speed)),
    volume: Math.max(0, Math.min(1, params.volume)),
    createdAt: Date.now()
  }
  voices.set(id, profile)
  logger.info('Created voice profile', { id, name: profile.name })
  return profile
}

// ---------------------------------------------------------------------------
// Character ↔ voice binding
// ---------------------------------------------------------------------------

const characterVoiceMap = new Map<string, string>()

export function bindCharacterVoice(characterId: string, voiceId: string): void {
  if (!voices.has(voiceId)) {
    logger.warn('Cannot bind — voice not found', { voiceId })
    return
  }
  characterVoiceMap.set(characterId, voiceId)
  logger.info('Bound character to voice', { characterId, voiceId })
}

// ---------------------------------------------------------------------------
// Voice sample generation (mock — returns data-URI of silence or uses TTS)
// ---------------------------------------------------------------------------

export async function generateVoiceSample(voice: VoiceProfile, text: string): Promise<string> {
  logger.info('Generating voice sample', { voiceId: voice.id, text: text.slice(0, 30) })

  // In production this would call a TTS engine. Mock: return a short silence WAV.
  try {
    // Minimal WAV header for ~0.1s silence at 22050Hz mono 16-bit
    const sampleRate = 22050
    const duration = 0.1
    const numSamples = Math.floor(sampleRate * duration)
    const dataSize = numSamples * 2
    const buffer = new ArrayBuffer(44 + dataSize)
    const view = new DataView(buffer)

    const writeStr = (off: number, str: string) => {
      for (let i = 0; i < str.length; i++) view.setUint8(off + i, str.charCodeAt(i))
    }
    writeStr(0, 'RIFF')
    view.setUint32(4, 36 + dataSize, true)
    writeStr(8, 'WAVE')
    writeStr(12, 'fmt ')
    view.setUint32(16, 16, true)
    view.setUint16(20, 1, true) // PCM
    view.setUint16(22, 1, true) // mono
    view.setUint32(24, sampleRate, true)
    view.setUint32(28, sampleRate * 2, true)
    view.setUint16(32, 2, true)
    view.setUint16(34, 16, true)
    writeStr(36, 'data')
    view.setUint32(40, dataSize, true)

    // All zeros = silence
    const blob = new Blob([buffer], { type: 'audio/wav' })
    return URL.createObjectURL(blob)
  } catch (err) {
    logger.error('Failed to generate voice sample', err as Error)
    return ''
  }
}

// ---------------------------------------------------------------------------
// Dubbing script generation
// ---------------------------------------------------------------------------

function mapEmotion(raw?: string): VoiceEmotion {
  const lower = (raw ?? 'neutral').toLowerCase()
  if (lower.includes('angry') || lower.includes('mad')) return 'angry'
  if (lower.includes('sad') || lower.includes('cry')) return 'sad'
  if (lower.includes('happy') || lower.includes('joy') || lower.includes('excited')) return 'happy'
  if (lower.includes('whisper') || lower.includes('quiet')) return 'whisper'
  if (lower.includes('shout') || lower.includes('yell') || lower.includes('scream')) return 'shout'
  return 'neutral'
}

export function generateDubbingScript(dialogues: DialogueLine[], characters: Character[]): DubbingScript {
  const charMap = new Map(characters.map((c) => [c.id, c]))
  const lines: DubbingLine[] = []
  let totalDuration = 0

  let prevCharId = ''

  for (const d of dialogues) {
    const char = charMap.get(d.characterId)
    const voice = characterVoiceMap.get(d.characterId) ? voices.get(characterVoiceMap.get(d.characterId)!) : undefined
    const emotion = mapEmotion(d.emotion)
    const speed = voice?.speed ?? 1.0

    // Estimate duration: ~100ms per character at speed 1.0 (CJK), ~60ms (English)
    const charCount = d.text.length
    const baseMsPerChar = /[\u4e00-\u9fff\u3040-\u309f\u30a0-\u30ff]/.test(d.text) ? 100 : 60
    const lineDuration = Math.round((charCount * baseMsPerChar) / speed)

    // Pause between different speakers
    const pauseBefore = d.characterId !== prevCharId && prevCharId !== '' ? 500 : 150

    lines.push({
      characterId: d.characterId,
      characterName: char?.name ?? 'Unknown',
      text: d.text,
      emotion,
      speed,
      pauseBefore,
      pauseAfter: 100
    })

    totalDuration += pauseBefore + lineDuration + 100
    prevCharId = d.characterId
  }

  logger.info('Generated dubbing script', { lines: lines.length, durationMs: totalDuration })
  return { lines, totalDuration, characterIds: [...new Set(dialogues.map((d) => d.characterId))] }
}

export function estimateDubbingDuration(script: DubbingScript): number {
  return script.totalDuration
}

// ---------------------------------------------------------------------------
// Ambient sound presets (15)
// ---------------------------------------------------------------------------

const AMBIENT_PRESETS: AmbientPreset[] = [
  { id: 'amb-city', name: 'City', category: 'urban', volume: 0.6, loop: true, fadeIn: 1, fadeOut: 1 },
  { id: 'amb-forest', name: 'Forest', category: 'nature', volume: 0.5, loop: true, fadeIn: 2, fadeOut: 2 },
  { id: 'amb-rain', name: 'Rain', category: 'weather', volume: 0.7, loop: true, fadeIn: 1, fadeOut: 1.5 },
  { id: 'amb-classroom', name: 'Classroom', category: 'indoor', volume: 0.4, loop: true, fadeIn: 0.5, fadeOut: 0.5 },
  { id: 'amb-battlefield', name: 'Battlefield', category: 'action', volume: 0.8, loop: true, fadeIn: 0.3, fadeOut: 1 },
  { id: 'amb-cafe', name: 'Café', category: 'indoor', volume: 0.4, loop: true, fadeIn: 1, fadeOut: 1 },
  { id: 'amb-beach', name: 'Beach', category: 'nature', volume: 0.5, loop: true, fadeIn: 2, fadeOut: 2 },
  { id: 'amb-hospital', name: 'Hospital', category: 'indoor', volume: 0.3, loop: true, fadeIn: 1, fadeOut: 1 },
  { id: 'amb-train', name: 'Train', category: 'transport', volume: 0.5, loop: true, fadeIn: 1, fadeOut: 1 },
  { id: 'amb-thunder', name: 'Thunderstorm', category: 'weather', volume: 0.7, loop: true, fadeIn: 0.5, fadeOut: 2 },
  { id: 'amb-crowd', name: 'Crowd', category: 'urban', volume: 0.6, loop: true, fadeIn: 0.5, fadeOut: 0.5 },
  { id: 'amb-night', name: 'Night Ambience', category: 'nature', volume: 0.3, loop: true, fadeIn: 2, fadeOut: 2 },
  { id: 'amb-space', name: 'Space', category: 'sci-fi', volume: 0.2, loop: true, fadeIn: 3, fadeOut: 3 },
  { id: 'amb-museum', name: 'Museum', category: 'indoor', volume: 0.3, loop: true, fadeIn: 1.5, fadeOut: 1.5 },
  { id: 'amb-festival', name: 'Festival', category: 'urban', volume: 0.6, loop: true, fadeIn: 0.5, fadeOut: 1 }
]

export function getAmbientPresets(): AmbientPreset[] {
  return [...AMBIENT_PRESETS]
}

// ---------------------------------------------------------------------------
// Action sound presets (10)
// ---------------------------------------------------------------------------

const ACTION_PRESETS: ActionSoundPreset[] = [
  { id: 'act-footstep', name: 'Footsteps', volume: 0.6, category: 'movement' },
  { id: 'act-door', name: 'Door Close', volume: 0.7, category: 'interaction' },
  { id: 'act-explosion', name: 'Explosion', volume: 0.9, category: 'impact' },
  { id: 'act-glass', name: 'Glass Break', volume: 0.8, category: 'impact' },
  { id: 'act-wind', name: 'Wind', volume: 0.5, category: 'nature' },
  { id: 'act-punch', name: 'Punch Hit', volume: 0.7, category: 'combat' },
  { id: 'act-slash', name: 'Sword Slash', volume: 0.8, category: 'combat' },
  { id: 'act-phone', name: 'Phone Ring', volume: 0.5, category: 'device' },
  { id: 'act-water', name: 'Water Splash', volume: 0.6, category: 'nature' },
  { id: 'act-engine', name: 'Engine Rev', volume: 0.7, category: 'vehicle' }
]

export function getActionSoundPresets(): ActionSoundPreset[] {
  return [...ACTION_PRESETS]
}
