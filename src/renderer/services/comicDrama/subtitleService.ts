/**
 * @file Subtitle Service — generate and parse subtitle files (SRT / VTT / ASS).
 *
 * Provides auto-timing allocation, multi-format rendering, and SRT parsing.
 */

import { loggerService } from '@logger'

const logger = loggerService.withContext('SubtitleService')

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

export interface SubtitleCue {
  index: number
  startTimeMs: number
  endTimeMs: number
  text: string
  characterName?: string
}

export interface SubtitleFile {
  cues: SubtitleCue[]
  format: 'srt' | 'ass' | 'vtt'
}

export interface AssStyle {
  fontName?: string
  fontSize?: number
  primaryColor?: string // ASS hex format &HBBGGRR&
  outlineColor?: string
  outlineWidth?: number
  alignment?: number // 1-9 numpad layout, default 2 (bottom center)
  marginV?: number // vertical margin
}

// ---------------------------------------------------------------------------
// Time formatting helpers
// ---------------------------------------------------------------------------

/** Format milliseconds as HH:MM:SS,mmm (SRT / VTT style) */
function formatTimeSrt(ms: number): string {
  const totalSec = Math.floor(ms / 1000)
  const hours = Math.floor(totalSec / 3600)
  const minutes = Math.floor((totalSec % 3600) / 60)
  const seconds = totalSec % 60
  const millis = ms % 1000
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)},${pad3(millis)}`
}

/** Format milliseconds as HH:MM:SS.mmm (VTT uses . instead of ,) */
function formatTimeVtt(ms: number): string {
  return formatTimeSrt(ms).replace(',', '.')
}

/** Format milliseconds as H:MM:SS.cc (ASS centiseconds) */
function formatTimeAss(ms: number): string {
  const totalSec = Math.floor(ms / 1000)
  const hours = Math.floor(totalSec / 3600)
  const minutes = Math.floor((totalSec % 3600) / 60)
  const seconds = totalSec % 60
  const centiseconds = Math.floor((ms % 1000) / 10)
  return `${hours}:${pad(minutes)}:${pad(seconds)}.${pad2(centiseconds)}`
}

function pad(n: number): string {
  return n.toString().padStart(2, '0')
}
function pad2(n: number): string {
  return n.toString().padStart(2, '0')
}
function pad3(n: number): string {
  return n.toString().padStart(3, '0')
}

// ---------------------------------------------------------------------------
// Public API — generation
// ---------------------------------------------------------------------------

/**
 * Auto-allocate timing for dialogue lines across a total duration.
 *
 * Distributes time proportionally by text length, with configurable gaps.
 */
export function autoTimeDialogues(
  dialogues: Array<{ text: string; characterName?: string }>,
  totalDurationMs: number,
  options?: { gapMs?: number }
): Array<{ text: string; characterName?: string; startTimeMs: number; endTimeMs: number }> {
  const gapMs = options?.gapMs ?? 500
  const totalGaps = Math.max(0, dialogues.length - 1) * gapMs
  const availableMs = totalDurationMs - totalGaps - gapMs // leading + trailing gap

  if (availableMs <= 0 || dialogues.length === 0) {
    logger.warn('No time available for dialogues', { totalDurationMs, dialogueCount: dialogues.length })
    return []
  }

  // Proportional allocation by character count
  const totalChars = dialogues.reduce((sum, d) => sum + d.text.length, 0)
  const charMs = totalChars > 0 ? availableMs / totalChars : availableMs / dialogues.length

  let currentTime = gapMs // start after initial gap

  return dialogues.map((d) => {
    const durationMs = Math.round(d.text.length * charMs)
    const startTimeMs = Math.round(currentTime)
    const endTimeMs = startTimeMs + durationMs
    currentTime = endTimeMs + gapMs

    return {
      text: d.text,
      characterName: d.characterName,
      startTimeMs,
      endTimeMs
    }
  })
}

/**
 * Generate subtitle content from timed dialogues.
 */
export function generateSubtitles(
  dialogues: Array<{ text: string; characterName?: string; startTimeMs: number; endTimeMs: number }>,
  format: 'srt' | 'ass' | 'vtt' = 'srt'
): string {
  try {
    const cues: SubtitleCue[] = dialogues.map((d, i) => ({
      index: i + 1,
      startTimeMs: d.startTimeMs,
      endTimeMs: d.endTimeMs,
      text: d.text,
      characterName: d.characterName
    }))

    switch (format) {
      case 'srt':
        return renderSrt(cues)
      case 'vtt':
        return renderVtt(cues)
      case 'ass':
        return renderAss(cues)
      default:
        return renderSrt(cues)
    }
  } catch (error) {
    logger.error('generateSubtitles failed', error)
    return ''
  }
}

// ---------------------------------------------------------------------------
// SRT
// ---------------------------------------------------------------------------

/**
 * Render cues as SRT format string.
 */
export function renderSrt(cues: SubtitleCue[]): string {
  return cues
    .map((cue) => {
      const prefix = cue.characterName ? `- ${cue.characterName}\n` : ''
      return `${cue.index}\n${formatTimeSrt(cue.startTimeMs)} --> ${formatTimeSrt(cue.endTimeMs)}\n${prefix}${cue.text}\n`
    })
    .join('\n')
}

// ---------------------------------------------------------------------------
// VTT
// ---------------------------------------------------------------------------

/**
 * Render cues as WebVTT format string.
 */
export function renderVtt(cues: SubtitleCue[]): string {
  const header = 'WEBVTT\n\n'
  const body = cues
    .map((cue) => {
      const prefix = cue.characterName ? `<v ${cue.characterName}>` : ''
      return `${formatTimeVtt(cue.startTimeMs)} --> ${formatTimeVtt(cue.endTimeMs)}\n${prefix}${cue.text}\n`
    })
    .join('\n')

  return header + body
}

// ---------------------------------------------------------------------------
// ASS
// ---------------------------------------------------------------------------

/**
 * Render cues as ASS (Advanced SubStation Alpha) format string.
 */
export function renderAss(cues: SubtitleCue[], style: AssStyle = {}): string {
  const fontName = style.fontName ?? 'Arial'
  const fontSize = style.fontSize ?? 24
  const primaryColor = style.primaryColor ?? '&H00FFFFFF'
  const outlineColor = style.outlineColor ?? '&H00000000'
  const outlineWidth = style.outlineWidth ?? 2
  const alignment = style.alignment ?? 2
  const marginV = style.marginV ?? 30

  const header = `[Script Info]
Title: Comic Drama Subtitles
ScriptType: v4.00+
PlayResX: 1920
PlayResY: 1080
WrapStyle: 0

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,${fontName},${fontSize},${primaryColor},&H000000FF,${outlineColor},&H80000000,0,0,0,0,100,100,0,0,1,${outlineWidth},0,${alignment},10,10,${marginV},1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`

  const events = cues
    .map((cue) => {
      const text = cue.characterName ? `{\\b1}${cue.characterName}{\\b0}\\N${cue.text}` : cue.text
      return `Dialogue: 0,${formatTimeAss(cue.startTimeMs)},${formatTimeAss(cue.endTimeMs)},Default,,0,0,0,,${text}`
    })
    .join('\n')

  return header + events + '\n'
}

// ---------------------------------------------------------------------------
// Parsing
// ---------------------------------------------------------------------------

/**
 * Parse an SRT content string into SubtitleCue array.
 */
export function parseSrt(srtContent: string): SubtitleCue[] {
  try {
    const cues: SubtitleCue[] = []

    // Normalize line endings
    const normalized = srtContent.replace(/\r\n/g, '\n').replace(/\r/g, '\n')
    // Split by blank lines (each cue block is separated by one or more blank lines)
    const blocks = normalized.split(/\n\n+/)

    for (const block of blocks) {
      const lines = block.trim().split('\n')
      if (lines.length < 3) continue

      const index = parseInt(lines[0], 10)
      if (isNaN(index)) continue

      const timeMatch = lines[1].match(/(\d{2}):(\d{2}):(\d{2})[,.](\d{3})\s*-->\s*(\d{2}):(\d{2}):(\d{2})[,.](\d{3})/)
      if (!timeMatch) continue

      const startMs =
        parseInt(timeMatch[1]) * 3600000 +
        parseInt(timeMatch[2]) * 60000 +
        parseInt(timeMatch[3]) * 1000 +
        parseInt(timeMatch[4])

      const endMs =
        parseInt(timeMatch[5]) * 3600000 +
        parseInt(timeMatch[6]) * 60000 +
        parseInt(timeMatch[7]) * 1000 +
        parseInt(timeMatch[8])

      const textLines = lines.slice(2)
      const fullText = textLines.join('\n')

      // Check for character name prefix (e.g. "- Name\nText")
      let characterName: string | undefined
      let text = fullText
      const nameMatch = fullText.match(/^-\s*(.+?)\n([\s\S]*)$/)
      if (nameMatch) {
        characterName = nameMatch[1]
        text = nameMatch[2]
      }

      cues.push({ index, startTimeMs: startMs, endTimeMs: endMs, text, characterName })
    }

    logger.info('Parsed SRT', { cueCount: cues.length })
    return cues
  } catch (error) {
    logger.error('parseSrt failed', error)
    return []
  }
}
