/**
 * @file Mood Composer — AI-assisted BGM mood curve planning.
 *
 * Analyzes script scenes for emotional content, maps emotions to music
 * parameters, and generates a BGM plan with automatic transitions.
 */

import AiProvider, { type AiProviderConfig } from '@renderer/aiCore/AiProvider'
import type { Model, Provider } from '@renderer/types'
import * as z from 'zod'
import { loggerService } from '@logger'
import type { ScriptScene } from '@shared/data/types/comicDrama'

const logger = loggerService.withContext('MoodComposer')

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

/** Mood intensity from -3 (very negative) to +3 (very positive) */
export type MoodLevel = -3 | -2 | -1 | 0 | 1 | 2 | 3

export interface MoodPoint {
  sceneIndex: number
  sceneTitle: string
  mood: MoodLevel
  energy: number // 0-10
  tension: number // 0-10
  valence: number // 0-1 (unpleasant to pleasant)
}

export interface MoodCurve {
  points: MoodPoint[]
  dominantMood: string
  overallEnergy: number // average 0-10
  emotionalRange: number // standard deviation
}

export type MusicStyle =
  | 'orchestral'
  | 'electronic'
  | 'rock'
  | 'jazz'
  | 'piano_strings'
  | 'japanese_anime'
  | 'lofi_hiphop'
  | 'ambient'
  | 'folk_acoustic'
  | 'synthwave'
  | 'classical'
  | 'cinematic'
  | 'funk'
  | 'blues'
  | 'reggae'
  | 'metal'
  | 'chiptune'
  | 'ethnic_world'
  | 'minimalist'
  | 'industrial'

export type TimeSignature = '4/4_slow' | '4/4_medium' | '4/4_fast' | '3/4_waltz' | '6/8' | 'irregular'

export interface MusicParams {
  bpm: number
  key: string // e.g. 'C_minor', 'D_major'
  timbre: string
  dynamics: 'pp' | 'p' | 'mp' | 'mf' | 'f' | 'ff'
  timeSignature: TimeSignature
  instruments: string[]
}

export interface BGMPlan {
  style: MusicStyle
  scenes: {
    sceneIndex: number
    sceneTitle: string
    params: MusicParams
    durationHint: string
  }[]
  transitions: TransitionParams[]
}

export interface TransitionParams {
  fromScene: number
  toScene: number
  type: 'crossfade' | 'crescendo' | 'decrescendo' | 'abrupt' | 'beat_drop' | 'silence'
  durationSec: number
  description: string
}

// ---------------------------------------------------------------------------
// Mood → Music mapping tables
// ---------------------------------------------------------------------------

const MOOD_TO_KEY: Record<number, string> = {
  '-3': 'C_minor',
  '-2': 'D_minor',
  '-1': 'E_minor',
  '0': 'A_minor',
  '1': 'F_major',
  '2': 'G_major',
  '3': 'C_major'
}

const MOOD_TO_BPM: Record<number, number> = {
  '-3': 60,
  '-2': 70,
  '-1': 80,
  '0': 100,
  '1': 110,
  '2': 120,
  '3': 140
}

const MOOD_TO_DYNAMICS: Record<number, MusicParams['dynamics']> = {
  '-3': 'pp',
  '-2': 'p',
  '-1': 'mp',
  '0': 'mf',
  '1': 'mf',
  '2': 'f',
  '3': 'ff'
}

const MOOD_TO_INSTRUMENTS: Record<number, string[]> = {
  '-3': ['cello', 'bass_drum', 'pipe_organ'],
  '-2': ['viola', 'piano', 'rain_sticks'],
  '-1': ['violin', 'acoustic_guitar', 'soft_pad'],
  '0': ['piano', 'strings', 'light_percussion'],
  '1': ['guitar', 'ukulele', 'claps'],
  '2': ['electric_guitar', 'synth', 'drums'],
  '3': ['brass', 'synth_lead', 'drums', 'bass']
}

const MOOD_TO_TIME_SIG: Record<number, TimeSignature> = {
  '-3': '4/4_slow',
  '-2': '4/4_slow',
  '-1': '3/4_waltz',
  '0': '4/4_medium',
  '1': '4/4_medium',
  '2': '4/4_fast',
  '3': '4/4_fast'
}

const ENERGY_TO_BPM_MODIFIER = { low: -15, medium: 0, high: 15 }

// ---------------------------------------------------------------------------
// Heuristic mood extraction (works without LLM)
// ---------------------------------------------------------------------------

const EMOTION_MOOD_MAP: Record<string, { mood: MoodLevel; energy: number; tension: number; valence: number }> = {
  happy: { mood: 2, energy: 7, tension: 2, valence: 0.9 },
  joyful: { mood: 3, energy: 8, tension: 2, valence: 0.95 },
  sad: { mood: -2, energy: 3, tension: 3, valence: 0.2 },
  melancholy: { mood: -2, energy: 2, tension: 2, valence: 0.3 },
  angry: { mood: -3, energy: 9, tension: 9, valence: 0.1 },
  rage: { mood: -3, energy: 10, tension: 10, valence: 0.05 },
  fear: { mood: -2, energy: 6, tension: 8, valence: 0.15 },
  terrified: { mood: -3, energy: 8, tension: 10, valence: 0.05 },
  surprise: { mood: 1, energy: 7, tension: 6, valence: 0.6 },
  calm: { mood: 1, energy: 2, tension: 1, valence: 0.7 },
  peaceful: { mood: 2, energy: 1, tension: 0, valence: 0.85 },
  tense: { mood: -1, energy: 5, tension: 7, valence: 0.3 },
  dramatic: { mood: -1, energy: 7, tension: 8, valence: 0.4 },
  mysterious: { mood: -1, energy: 4, tension: 6, valence: 0.35 },
  romantic: { mood: 2, energy: 4, tension: 2, valence: 0.85 },
  epic: { mood: 3, energy: 10, tension: 8, valence: 0.7 },
  horror: { mood: -3, energy: 5, tension: 10, valence: 0.05 },
  hopeful: { mood: 1, energy: 5, tension: 3, valence: 0.75 },
  nostalgic: { mood: 0, energy: 3, tension: 2, valence: 0.5 },
  action: { mood: 1, energy: 9, tension: 7, valence: 0.6 }
}

function extractSceneMood(scene: ScriptScene): MoodPoint {
  let totalMood = 0
  let totalEnergy = 0
  let totalTension = 0
  let totalValence = 0
  let count = 0

  for (const panel of scene.panels) {
    if (panel.emotion) {
      const normalized = panel.emotion.toLowerCase()
      const mapping = EMOTION_MOOD_MAP[normalized]
      if (mapping) {
        totalMood += mapping.mood
        totalEnergy += mapping.energy
        totalTension += mapping.tension
        totalValence += mapping.valence
        count++
      }
    }
  }

  if (count === 0) {
    return {
      sceneIndex: 0,
      sceneTitle: scene.title ?? 'untitled',
      mood: 0,
      energy: 5,
      tension: 5,
      valence: 0.5
    }
  }

  return {
    sceneIndex: 0,
    sceneTitle: scene.title ?? 'untitled',
    mood: Math.round(Math.max(-3, Math.min(3, totalMood / count))) as MoodLevel,
    energy: Math.round(totalEnergy / count),
    tension: Math.round(totalTension / count),
    valence: Math.round((totalValence / count) * 100) / 100
  }
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Extract a mood curve from script scenes.
 * Uses heuristic analysis; optionally enhances with LLM if model/provider given.
 */
export async function extractMoodCurve(scenes: ScriptScene[], model?: Model, provider?: Provider): Promise<MoodCurve> {
  logger.info('Extracting mood curve', { sceneCount: scenes.length })

  // Heuristic extraction (always available)
  const points: MoodPoint[] = scenes.map((scene, index) => {
    const moodPoint = extractSceneMood(scene)
    return { ...moodPoint, sceneIndex: index }
  })

  // Calculate overall stats
  const avgEnergy = points.reduce((s, p) => s + p.energy, 0) / (points.length || 1)
  const avgMood = points.reduce((s, p) => s + p.mood, 0) / (points.length || 1)
  const moodStdDev = Math.sqrt(points.reduce((s, p) => s + Math.pow(p.mood - avgMood, 2), 0) / (points.length || 1))

  const dominantMood = avgMood > 1 ? 'positive' : avgMood < -1 ? 'negative' : 'neutral'

  const curve: MoodCurve = {
    points,
    dominantMood,
    overallEnergy: Math.round(avgEnergy * 10) / 10,
    emotionalRange: Math.round(moodStdDev * 100) / 100
  }

  // Optional: LLM enhancement
  if (model && provider) {
    try {
      const ai = new AiProvider(model, provider)
      const config: AiProviderConfig = {
        assistant: {
          id: '__mood_composer__',
          name: 'MoodComposer',
          prompt: '',
          type: 'comic',
          topics: []
        },
        callType: 'comic-mood',
        streamOutput: false,
        enableReasoning: false,
        isPromptToolUse: false,
        isSupportedToolUse: false,
        enableWebSearch: false,
        enableGenerateImage: false,
        enableUrlContext: false
      }

      const { getText } = await ai.completions(
        model.id,
        {
          messages: [
            {
              role: 'system',
              content:
                'Rate each scene mood from -3 to 3. Return JSON array: [{"mood": number, "energy": number, "tension": number}]'
            },
            {
              role: 'user',
              content: JSON.stringify(
                scenes.map((s) => ({
                  title: s.title,
                  emotions: s.panels.map((p) => p.emotion).filter(Boolean)
                }))
              )
            }
          ]
        },
        config
      )

      const raw = getText()
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim()

      const LlmMoodEntrySchema = z.object({
        mood: z.number(),
        energy: z.number(),
        tension: z.number()
      })

      let llmMoods: Array<{ mood: number; energy: number; tension: number }>
      try {
        llmMoods = z.array(LlmMoodEntrySchema).parse(JSON.parse(raw))
      } catch (parseError) {
        logger.error('LLM mood response failed Zod validation', parseError as Error)
        llmMoods = []
      }

      // Blend LLM results with heuristic
      if (llmMoods.length === points.length) {
        for (let i = 0; i < points.length; i++) {
          points[i].mood = Math.round(points[i].mood * 0.5 + llmMoods[i].mood * 0.5) as MoodLevel
          points[i].energy = Math.round(points[i].energy * 0.5 + llmMoods[i].energy * 0.5)
        }
      }
    } catch (error) {
      logger.warn('LLM mood enhancement failed, using heuristic only', error as Error)
    }
  }

  logger.info('Mood curve extracted', {
    dominantMood,
    overallEnergy: curve.overallEnergy
  })

  return curve
}

/**
 * Map a mood level to concrete music parameters.
 */
export function moodToMusicParams(mood: MoodLevel, energy?: number): MusicParams {
  const key = String(mood) as keyof typeof MOOD_TO_KEY
  let bpm = MOOD_TO_BPM[key] ?? 100
  if (energy !== undefined) {
    const modifier =
      energy > 7 ? ENERGY_TO_BPM_MODIFIER.high : energy < 4 ? ENERGY_TO_BPM_MODIFIER.low : ENERGY_TO_BPM_MODIFIER.medium
    bpm = bpm + modifier
  }

  return {
    bpm,
    key: MOOD_TO_KEY[key] ?? 'A_minor',
    timbre: mood >= 1 ? 'bright' : mood <= -2 ? 'dark' : 'neutral',
    dynamics: MOOD_TO_DYNAMICS[key] ?? 'mf',
    timeSignature: MOOD_TO_TIME_SIG[key] ?? '4/4_medium',
    instruments: MOOD_TO_INSTRUMENTS[key] ?? ['piano', 'strings']
  }
}

/**
 * Compose a full BGM plan from a mood curve and music style.
 */
export function composeBGMPlan(moodCurve: MoodCurve, style: MusicStyle): BGMPlan {
  const scenes: BGMPlan['scenes'] = moodCurve.points.map((point) => ({
    sceneIndex: point.sceneIndex,
    sceneTitle: point.sceneTitle,
    params: moodToMusicParams(point.mood, point.energy),
    durationHint: point.energy > 7 ? '30-60s per scene' : point.energy > 4 ? '45-90s per scene' : '60-120s per scene'
  }))

  const transitions: TransitionParams[] = []
  for (let i = 0; i < moodCurve.points.length - 1; i++) {
    const current = moodCurve.points[i]
    const next = moodCurve.points[i + 1]
    if (!next) break

    const moodDiff = Math.abs(next.mood - current.mood)
    const energyDiff = Math.abs(next.energy - current.energy)

    const transitionType: TransitionParams['type'] =
      moodDiff >= 3 ? 'abrupt' : energyDiff >= 4 ? 'crescendo' : moodDiff >= 2 ? 'crossfade' : 'crossfade'

    transitions.push({
      fromScene: i,
      toScene: i + 1,
      type: transitionType,
      durationSec: moodDiff >= 2 ? 3 : 2,
      description:
        moodDiff >= 3
          ? `Sharp mood shift: ${current.mood > next.mood ? 'dark turn' : 'sudden hope'}`
          : energyDiff >= 4
            ? `Energy ${current.energy > next.energy ? 'drops' : 'builds'}`
            : 'Smooth transition'
    })
  }

  logger.info('BGM plan composed', {
    style,
    sceneCount: scenes.length,
    transitionCount: transitions.length
  })

  return { style, scenes, transitions }
}

/**
 * Generate transition parameters between two music parameter sets.
 */
export function generateTransition(from: MusicParams, to: MusicParams, durationSec: number): TransitionParams {
  const bpmDiff = Math.abs(from.bpm - to.bpm)
  const keyChange = from.key !== to.key
  const dynamicShift = from.dynamics !== to.dynamics ? 'dynamic change' : 'same dynamic'

  let type: TransitionParams['type'] = 'crossfade'
  if (bpmDiff > 30) type = 'beat_drop'
  else if (keyChange) type = 'crescendo'
  else if (durationSec <= 1) type = 'abrupt'

  return {
    fromScene: -1, // caller should fill these
    toScene: -1,
    type,
    durationSec,
    description: `${from.key} → ${to.key} | ${from.bpm}bpm → ${to.bpm}bpm | ${dynamicShift}`
  }
}
