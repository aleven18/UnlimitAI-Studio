/**
 * @file Multi-Language Comic — translation, typesetting adaptation & localization.
 *
 * Extracts text from panels, translates via LLM with character-personality
 * preservation, adapts bubble sizes for text expansion, and checks cultural
 * sensitivities.
 */

import * as z from 'zod'
import { loggerService } from '@logger'
import AiProvider, { type AiProviderConfig } from '@renderer/aiCore/AiProvider'
import type { Model, Provider } from '@renderer/types'

const logger = loggerService.withContext('MultiLangComic')

// Minimal config for internal LLM calls
const aiConfig: AiProviderConfig = {
  assistant: { id: '__multi_lang__', name: 'MultiLangComic', prompt: '', type: 'comic', topics: [] },
  callType: 'comic-translate',
  streamOutput: false
} as AiProviderConfig

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

export interface ExtractedText {
  panelIndex: number
  type: 'dialogue' | 'narration' | 'sfx'
  text: string
  characterId?: string
  bubbleIndex?: number
}

export interface TranslatedText extends ExtractedText {
  translatedText: string
  sourceLang: string
  targetLang: string
}

export interface BubbleSize {
  width: number
  height: number
}

export interface BubbleData {
  x: number
  y: number
  width: number
  height: number
  text: string
  fontSize: number
}

export interface CulturalWarning {
  severity: 'info' | 'warning' | 'error'
  category: string // e.g. 'gesture', 'color', 'symbol', 'number'
  description: string
  suggestion: string
}

export interface PanelData {
  index: number
  dialogues: { characterId: string; text: string }[]
  narration?: string
  sfx?: string[]
}

// ---------------------------------------------------------------------------
// Text expansion ratios (target characters / source characters)
// ---------------------------------------------------------------------------

const EXPANSION_RATIOS: Record<string, Record<string, number>> = {
  zh: { en: 2.5, ja: 1.2, ko: 1.3, fr: 2.8, de: 2.6, es: 2.7, ar: 2.4, ru: 2.3, pt: 2.6 },
  en: { zh: 0.5, ja: 0.7, ko: 0.6, fr: 1.2, de: 1.1, es: 1.15, ar: 1.3, ru: 1.3, pt: 1.1 },
  ja: { en: 2.2, zh: 1.1, ko: 1.1, fr: 2.5, de: 2.4, es: 2.5, ar: 2.2, ru: 2.1, pt: 2.4 }
}

export function getExpansionRatio(sourceLang: string, targetLang: string): number {
  const src = sourceLang.split('-')[0].toLowerCase()
  const tgt = targetLang.split('-')[0].toLowerCase()
  return EXPANSION_RATIOS[src]?.[tgt] ?? 1.5
}

// ---------------------------------------------------------------------------
// RTL & vertical text support
// ---------------------------------------------------------------------------

const RTL_LANGUAGES = new Set(['ar', 'he', 'fa', 'ur', 'arc', 'dv'])
const VERTICAL_LANGUAGES = new Set(['ja', 'zh', 'ko'])

export function isRTLLanguage(lang: string): boolean {
  return RTL_LANGUAGES.has(lang.split('-')[0].toLowerCase())
}

export function isVerticalTextLanguage(lang: string): boolean {
  return VERTICAL_LANGUAGES.has(lang.split('-')[0].toLowerCase())
}

// ---------------------------------------------------------------------------
// Text extraction from panels
// ---------------------------------------------------------------------------

export function extractTextsFromPanels(panels: PanelData[]): ExtractedText[] {
  const result: ExtractedText[] = []

  for (const panel of panels) {
    for (const d of panel.dialogues) {
      result.push({
        panelIndex: panel.index,
        type: 'dialogue',
        text: d.text,
        characterId: d.characterId
      })
    }
    if (panel.narration) {
      result.push({ panelIndex: panel.index, type: 'narration', text: panel.narration })
    }
    if (panel.sfx) {
      for (const s of panel.sfx) {
        result.push({ panelIndex: panel.index, type: 'sfx', text: s })
      }
    }
  }

  logger.info('Extracted texts from panels', { count: result.length })
  return result
}

// ---------------------------------------------------------------------------
// LLM Translation with mock fallback
// ---------------------------------------------------------------------------

export async function translateTexts(
  texts: ExtractedText[],
  targetLang: string,
  model?: Model,
  providerObj?: Provider
): Promise<TranslatedText[]> {
  if (texts.length === 0) return []

  // Try LLM translation
  if (model && providerObj) {
    try {
      return await translateWithLLM(texts, targetLang, model, providerObj)
    } catch (err) {
      logger.warn('LLM translation failed, using mock', err as Error)
    }
  }

  // Mock fallback: append language tag
  return texts.map((t) => ({
    ...t,
    translatedText: `[${targetLang}] ${t.text}`,
    sourceLang: 'auto',
    targetLang
  }))
}

async function translateWithLLM(
  texts: ExtractedText[],
  targetLang: string,
  model: Model,
  providerObj: Provider
): Promise<TranslatedText[]> {
  const lines = texts.map((t, i) => `[${i}] (${t.type}) ${t.text}`).join('\n')
  const prompt = `Translate the following comic texts to ${targetLang}. Preserve the tone and character personality. Return ONLY a JSON array of objects with "index" and "translation" keys.\n\n${lines}`

  const ai = new AiProvider(model, providerObj)
  const { getText } = await ai.completions(
    model.id,
    {
      messages: [
        {
          role: 'system',
          content: 'You are a professional comic translator. Return only valid JSON arrays, no markdown fences.'
        },
        { role: 'user', content: prompt }
      ]
    },
    aiConfig
  )

  const response = await getText()
  const cleaned = response
    .trim()
    .replace(/^```json?\n?/, '')
    .replace(/\n?```$/, '')

  try {
    const TranslationEntrySchema = z.object({
      index: z.number(),
      translation: z.string()
    })

    const parsed = z.array(TranslationEntrySchema).parse(JSON.parse(cleaned))

    return texts.map((t, i) => {
      const match = parsed.find((p: { index: number; translation: string }) => p.index === i)
      return {
        ...t,
        translatedText: match?.translation ?? t.text,
        sourceLang: 'auto',
        targetLang
      }
    })
  } catch {
    logger.warn('Failed to parse LLM translation response, using mock')
    return texts.map((t) => ({
      ...t,
      translatedText: t.text,
      sourceLang: 'auto',
      targetLang
    }))
  }
}

// ---------------------------------------------------------------------------
// Bubble size adaptation
// ---------------------------------------------------------------------------

export function adaptBubbleSize(original: BubbleSize, text: string, lang: string): BubbleSize {
  const charCount = text.length
  // Estimate if CJK
  const isCJK = /[\u4e00-\u9fff\u3040-\u309f\u30a0-\u30ff]/.test(text)
  const charsPerLine = isCJK
    ? Math.floor(original.width / 16) // ~16px per CJK char
    : Math.floor(original.width / 8) // ~8px per Latin char

  const lines = Math.max(1, Math.ceil(charCount / Math.max(charsPerLine, 1)))
  const lineHeight = 20

  const neededHeight = lines * lineHeight + 16 // padding
  const neededWidth = original.width

  return {
    width: Math.max(neededWidth, original.width),
    height: Math.max(neededHeight, original.height)
  }
}

export function detectTextOverflow(bubble: BubbleData, text: string, fontSize: number): boolean {
  const charWidth = fontSize * 0.6
  const lineHeight = fontSize * 1.4
  const maxCharsPerLine = Math.floor((bubble.width - 16) / charWidth)
  const maxLines = Math.floor((bubble.height - 16) / lineHeight)
  const neededLines = Math.ceil(text.length / Math.max(maxCharsPerLine, 1))
  return neededLines > maxLines
}

// ---------------------------------------------------------------------------
// Translation memory (localStorage)
// ---------------------------------------------------------------------------

const TM_KEY = 'comicDrama:translationMemory'

export function saveTranslationMemory(source: string, target: string, lang: string): void {
  try {
    const tm = loadTranslationMemory()
    const key = `${lang}:${source}`
    tm.set(key, target)
    const obj = Object.fromEntries(tm)
    localStorage.setItem(TM_KEY, JSON.stringify(obj))
  } catch (err) {
    logger.error('Failed to save translation memory', err as Error)
  }
}

export function lookupTranslationMemory(source: string, lang: string): string | null {
  const tm = loadTranslationMemory()
  return tm.get(`${lang}:${source}`) ?? null
}

function loadTranslationMemory(): Map<string, string> {
  try {
    const raw = localStorage.getItem(TM_KEY)
    if (!raw) return new Map()
    return new Map(Object.entries(JSON.parse(raw)))
  } catch {
    return new Map()
  }
}

// ---------------------------------------------------------------------------
// Cultural sensitivity checks
// ---------------------------------------------------------------------------

interface CulturalRule {
  pattern: RegExp
  culture: string
  category: string
  severity: CulturalWarning['severity']
  description: string
  suggestion: string
}

const CULTURAL_RULES: CulturalRule[] = [
  // Gestures
  {
    pattern: /thumbs.?up/i,
    culture: 'middle-east',
    category: 'gesture',
    severity: 'warning',
    description: 'Thumbs up is offensive in some Middle Eastern countries',
    suggestion: 'Replace with a nod or OK gesture'
  },
  {
    pattern: /🤙|shaka/i,
    culture: 'global',
    category: 'gesture',
    severity: 'info',
    description: 'Shaka sign may not be universally understood',
    suggestion: 'Consider context clarity'
  },
  // Colors
  {
    pattern: /白色.*婚礼|wedding.*white/i,
    culture: 'china',
    category: 'color',
    severity: 'info',
    description: 'White is associated with mourning in Chinese culture',
    suggestion: 'Consider using red for wedding scenes'
  },
  {
    pattern: /红色.*婚礼|wedding.*red/i,
    culture: 'global',
    category: 'color',
    severity: 'info',
    description: 'Red is auspicious in Chinese culture but may signal danger in Western contexts',
    suggestion: 'Ensure context makes meaning clear'
  },
  // Numbers
  {
    pattern: /四|number.?4/i,
    culture: 'japan,china',
    category: 'number',
    severity: 'warning',
    description: 'Number 4 sounds like "death" in Japanese and Chinese',
    suggestion: 'Avoid using 4 as a room/floor number'
  },
  {
    pattern: /666/i,
    culture: 'western',
    category: 'number',
    severity: 'info',
    description: '666 is associated with the devil in Christian cultures',
    suggestion: 'Be aware of religious sensitivity'
  },
  // Symbols
  {
    pattern: /卍|swastika/i,
    culture: 'western',
    category: 'symbol',
    severity: 'error',
    description: 'Swastika is a Nazi symbol in Western contexts',
    suggestion: 'Remove or replace; in Asian contexts use distinct Buddhist manji'
  },
  {
    pattern: /🎃|jack.?o.lantern/i,
    culture: 'middle-east',
    category: 'symbol',
    severity: 'info',
    description: 'Halloween symbols may not resonate in non-Western cultures',
    suggestion: 'Consider local autumn festivals'
  }
]

export function checkCulturalSensitivities(content: string, targetCulture: string): CulturalWarning[] {
  const warnings: CulturalWarning[] = []
  const cultureLower = targetCulture.toLowerCase()

  for (const rule of CULTURAL_RULES) {
    if (!rule.culture.includes(cultureLower) && rule.culture !== 'global') continue
    if (rule.pattern.test(content)) {
      warnings.push({
        severity: rule.severity,
        category: rule.category,
        description: rule.description,
        suggestion: rule.suggestion
      })
    }
  }

  return warnings
}
