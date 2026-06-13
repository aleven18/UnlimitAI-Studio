/**
 * @file Novel Importer — parse TXT / EPUB files into structured chapters
 * for the comic-drama pipeline.
 *
 * Provides language detection, chapter splitting, and a helper to turn a
 * chapter into an LLM-ready script-generation prompt.
 */

import { loggerService } from '@logger'

const logger = loggerService.withContext('NovelImporter')

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

export interface NovelChapter {
  index: number
  title: string
  content: string
  wordCount: number
}

export interface NovelImportResult {
  title: string
  author?: string
  language: string
  totalWordCount: number
  chapters: NovelChapter[]
}

// ---------------------------------------------------------------------------
// Language detection
// ---------------------------------------------------------------------------

/**
 * Simple heuristic language detection based on Unicode character ranges.
 *
 * - CJK Unified Ideographs → 'zh'
 * - Hiragana / Katakana   → 'ja'
 * - Everything else       → 'en'
 */
export function detectLanguage(text: string): 'zh' | 'en' | 'ja' {
  let cjk = 0
  let hiragana = 0
  let katakana = 0
  let latin = 0

  for (const ch of text) {
    const code = ch.codePointAt(0)!
    if (code >= 0x4e00 && code <= 0x9fff) cjk++
    else if (code >= 0x3040 && code <= 0x309f) hiragana++
    else if (code >= 0x30a0 && code <= 0x30ff) katakana++
    else if ((code >= 0x41 && code <= 0x5a) || (code >= 0x61 && code <= 0x7a)) latin++
  }

  const ja = hiragana + katakana

  if (ja > cjk && ja > latin) return 'ja'
  if (cjk > latin && cjk > ja) return 'zh'
  return 'en'
}

// ---------------------------------------------------------------------------
// Chapter splitting
// ---------------------------------------------------------------------------

/** Common chapter-heading patterns across Chinese, English, and Japanese */
const CHAPTER_PATTERNS = [
  /^[\s]*第[零一二三四五六七八九十百千\d]+[章节回幕幕卷篇]/m, // 第X章/节/回...
  /^[\s]*Chapter\s+\d+/im, // Chapter 1
  /^[\s]*第\s*\d+\s*[章节話话]/m, // 第 1 章
  /^[\s]*#{1,3}\s+/m, // Markdown headings
  /^[\s]*-{3,}\s*$/m, // --- separators
  /^[\s]*_{3,}\s*$/m, // ___ separators
  /^[\s]*\*{3,}\s*$/m // *** separators
]

/**
 * Split raw text into chapters using common heading patterns.
 * Falls back to uniform splitting by word count when no patterns match.
 */
export function splitIntoChapters(
  text: string,
  options?: { maxWordsPerChapter?: number; minWordsPerChapter?: number }
): NovelChapter[] {
  const maxWords = options?.maxWordsPerChapter ?? 3000
  const minWords = options?.minWordsPerChapter ?? 500

  // Try pattern-based splitting
  const splitPoints: Array<{ index: number; title: string }> = []

  for (const pattern of CHAPTER_PATTERNS) {
    let match: RegExpExecArray | null
    const regex = new RegExp(pattern.source, pattern.flags)
    while ((match = regex.exec(text)) !== null) {
      const heading = match[0].trim()
      splitPoints.push({
        index: match.index,
        title: heading.length > 80 ? heading.slice(0, 80) + '…' : heading
      })
    }
    if (splitPoints.length > 0) break // use the first pattern that matches
  }

  // If we found chapter markers, split by them
  if (splitPoints.length >= 2) {
    splitPoints.sort((a, b) => a.index - b.index)
    const chapters: NovelChapter[] = []

    for (let i = 0; i < splitPoints.length; i++) {
      const start = splitPoints[i].index
      const end = i + 1 < splitPoints.length ? splitPoints[i + 1].index : text.length
      const content = text.slice(start, end).trim()

      if (content.length > 0) {
        chapters.push({
          index: chapters.length,
          title: splitPoints[i].title,
          content,
          wordCount: content.length
        })
      }
    }

    return chapters
  }

  // Fallback: uniform split by character/word count
  const chunks: string[] = []
  let pos = 0

  while (pos < text.length) {
    let end = Math.min(pos + maxWords, text.length)

    // Try to break at a paragraph boundary near maxWords
    if (end < text.length) {
      const paragraphBreak = text.lastIndexOf('\n\n', end)
      if (paragraphBreak > pos + minWords) {
        end = paragraphBreak
      } else {
        const lineBreak = text.lastIndexOf('\n', end)
        if (lineBreak > pos + minWords) {
          end = lineBreak
        }
      }
    }

    const chunk = text.slice(pos, end).trim()
    if (chunk.length >= minWords || chunks.length === 0) {
      chunks.push(chunk)
    } else {
      // Too small — merge with previous chunk
      if (chunks.length > 0) {
        chunks[chunks.length - 1] += '\n\n' + chunk
      }
    }
    pos = end
  }

  return chunks.map((content, index) => ({
    index,
    title: `Part ${index + 1}`,
    content,
    wordCount: content.length
  }))
}

// ---------------------------------------------------------------------------
// TXT parsing
// ---------------------------------------------------------------------------

/**
 * Parse a plain-text file into a structured NovelImportResult.
 */
export async function parseTxt(file: File): Promise<NovelImportResult> {
  try {
    logger.info('Parsing TXT file', { name: file.name, size: file.size })

    const text = await file.text()

    const title = file.name.replace(/\.txt$/i, '') || 'Untitled'
    const language = detectLanguage(text)
    const chapters = splitIntoChapters(text)
    const totalWordCount = chapters.reduce((sum, ch) => sum + ch.wordCount, 0)

    logger.info('TXT parsed', { language, chapterCount: chapters.length, totalWordCount })

    return { title, language, totalWordCount, chapters }
  } catch (error) {
    logger.error('parseTxt failed', error)
    throw error
  }
}

// ---------------------------------------------------------------------------
// EPUB parsing
// ---------------------------------------------------------------------------

/**
 * Minimal ZIP reader that works in the browser without external deps.
 *
 * Parses the ZIP central directory to locate files, then extracts their
 * deflated content using the browser's built-in DecompressionStream.
 */
async function readZipEntries(buffer: ArrayBuffer): Promise<Map<string, Uint8Array>> {
  const bytes = new Uint8Array(buffer)
  const entries = new Map<string, Uint8Array>()

  // Find End of Central Directory record (EOCD) — signature 0x06054b50
  let eocdOffset = -1
  for (let i = bytes.length - 22; i >= 0; i--) {
    if (bytes[i] === 0x50 && bytes[i + 1] === 0x4b && bytes[i + 2] === 0x05 && bytes[i + 3] === 0x06) {
      eocdOffset = i
      break
    }
  }

  if (eocdOffset < 0) {
    throw new Error('Invalid EPUB: not a valid ZIP archive')
  }

  const view = new DataView(buffer)

  // Read central directory offset and entry count from EOCD
  const cdEntryCount = view.getUint16(eocdOffset + 10, true)
  const cdOffset = view.getUint32(eocdOffset + 16, true)

  // Walk central directory entries
  let offset = cdOffset
  for (let i = 0; i < cdEntryCount; i++) {
    // Central directory file header signature 0x02014b50
    if (view.getUint32(offset) !== 0x02014b50) break

    const compressionMethod = view.getUint16(offset + 10, true)
    const compressedSize = view.getUint32(offset + 20, true)
    const _uncompressedSize = view.getUint32(offset + 24, true)
    const fileNameLen = view.getUint16(offset + 28, true)
    const extraLen = view.getUint16(offset + 30, true)
    const commentLen = view.getUint16(offset + 32, true)
    const localHeaderOffset = view.getUint32(offset + 42, true)

    const fileNameBytes = bytes.slice(offset + 46, offset + 46 + fileNameLen)
    const fileName = new TextDecoder().decode(fileNameBytes)

    // Move to next central directory entry
    offset += 46 + fileNameLen + extraLen + commentLen

    // Only process files (skip directories, MACOSX metadata, etc.)
    if (fileName.endsWith('/') || fileName.includes('__MACOSX') || fileName.startsWith('.')) {
      continue
    }

    // Read from local file header
    const lhFileNameLen = view.getUint16(localHeaderOffset + 26, true)
    const lhExtraLen = view.getUint16(localHeaderOffset + 28, true)
    const dataStart = localHeaderOffset + 30 + lhFileNameLen + lhExtraLen
    const compressedData = bytes.slice(dataStart, dataStart + compressedSize)

    let content: Uint8Array

    if (compressionMethod === 0) {
      // Stored (no compression)
      content = compressedData
    } else if (compressionMethod === 8) {
      // Deflated
      const ds = new DecompressionStream('deflate-raw')
      const writer = ds.writable.getWriter()
      writer.write(compressedData)
      writer.close()

      const reader = ds.readable.getReader()
      const chunks: Uint8Array[] = []
      while (true) {
        const { value, done } = await reader.read()
        if (done) break
        chunks.push(value)
      }

      // Combine chunks
      const totalLen = chunks.reduce((s, c) => s + c.length, 0)
      content = new Uint8Array(totalLen)
      let pos = 0
      for (const chunk of chunks) {
        content.set(chunk, pos)
        pos += chunk.length
      }
    } else {
      logger.warn('Unsupported ZIP compression method', { method: compressionMethod, fileName })
      continue
    }

    entries.set(fileName, content)
  }

  return entries
}

/**
 * Strip HTML tags and decode entities to extract plain text.
 */
function stripHtml(html: string): string {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  // Remove script/style elements
  doc.querySelectorAll('script, style').forEach((el) => el.remove())
  return (doc.body?.textContent ?? '').replace(/\n{3,}/g, '\n\n').trim()
}

/**
 * Parse an EPUB file into a structured NovelImportResult.
 *
 * Strategy:
 *  1. Read ZIP entries
 *  2. Find the OPF (content.opf / package.opf) to resolve spine order
 *  3. Extract text from each XHTML chapter in spine order
 *  4. Fall back to extracting all XHTML/HTML files if OPF is missing
 */
export async function parseEpub(file: File): Promise<NovelImportResult> {
  try {
    logger.info('Parsing EPUB file', { name: file.name, size: file.size })

    const buffer = await file.arrayBuffer()
    const entries = await readZipEntries(buffer)

    // Find the OPF file from META-INF/container.xml
    let opfPath = ''

    const containerXml = entries.get('META-INF/container.xml')
    if (containerXml) {
      const containerStr = new TextDecoder().decode(containerXml)
      const doc = new DOMParser().parseFromString(containerStr, 'text/xml')
      const rootfile = doc.querySelector('rootfile')
      if (rootfile) {
        opfPath = rootfile.getAttribute('full-path') ?? ''
      }
    }

    // Fallback: search for OPF manually
    if (!opfPath) {
      for (const name of entries.keys()) {
        if (name.endsWith('.opf') || name.endsWith('content.opf') || name.endsWith('package.opf')) {
          opfPath = name
          break
        }
      }
    }

    // Determine spine order of chapter files
    let chapterPaths: string[] = []

    if (opfPath && entries.has(opfPath)) {
      const opfStr = new TextDecoder().decode(entries.get(opfPath))
      const opfDoc = new DOMParser().parseFromString(opfStr, 'text/xml')

      // Build manifest: id → href
      const manifest = new Map<string, string>()
      opfDoc.querySelectorAll('manifest > item').forEach((item) => {
        const id = item.getAttribute('id') ?? ''
        const href = item.getAttribute('href') ?? ''
        manifest.set(id, href)
      })

      // Read spine order
      opfDoc.querySelectorAll('spine > itemref').forEach((itemref) => {
        const idref = itemref.getAttribute('idref') ?? ''
        const href = manifest.get(idref)
        if (href) {
          // Resolve relative to OPF directory
          const opfDir = opfPath.includes('/') ? opfPath.substring(0, opfPath.lastIndexOf('/') + 1) : ''
          chapterPaths.push(opfDir + href)
        }
      })
    }

    // Fallback: collect all HTML/XHTML files
    if (chapterPaths.length === 0) {
      chapterPaths = [...entries.keys()]
        .filter((n) => n.endsWith('.html') || n.endsWith('.xhtml') || n.endsWith('.htm'))
        .sort()
    }

    // Extract text from each chapter in order
    const chapters: NovelChapter[] = []
    let totalWordCount = 0
    let bookTitle = file.name.replace(/\.epub$/i, '') || 'Untitled'
    let author: string | undefined

    // Try to extract title/author from OPF metadata
    if (opfPath && entries.has(opfPath)) {
      const opfStr = new TextDecoder().decode(entries.get(opfPath))
      const opfDoc = new DOMParser().parseFromString(opfStr, 'text/xml')
      const titleEl = opfDoc.querySelector('metadata > title')
      if (titleEl?.textContent) bookTitle = titleEl.textContent.trim()
      const creatorEl = opfDoc.querySelector('metadata > creator')
      if (creatorEl?.textContent) author = creatorEl.textContent.trim()
    }

    for (const chapterPath of chapterPaths) {
      const data = entries.get(chapterPath)
      if (!data) continue

      const html = new TextDecoder().decode(data)
      const text = stripHtml(html)

      if (text.length < 20) continue // skip near-empty chapters

      const wordCount = text.length
      totalWordCount += wordCount

      // Try to extract chapter title from HTML <title> or <h1>
      const chapterDoc = new DOMParser().parseFromString(html, 'text/html')
      const h1 = chapterDoc.querySelector('h1, h2, title')
      const chapterTitle = h1?.textContent?.trim() || `Chapter ${chapters.length + 1}`

      chapters.push({
        index: chapters.length,
        title: chapterTitle,
        content: text,
        wordCount
      })
    }

    const fullText = chapters.map((ch) => ch.content).join(' ')
    const language = detectLanguage(fullText)

    logger.info('EPUB parsed', { language, chapterCount: chapters.length, totalWordCount })

    return { title: bookTitle, author, language, totalWordCount, chapters }
  } catch (error) {
    logger.error('parseEpub failed', error)
    throw error
  }
}

// ---------------------------------------------------------------------------
// Chapter → script prompt
// ---------------------------------------------------------------------------

/**
 * Convert a novel chapter into an LLM prompt for comic-script generation.
 */
export function chapterToScriptPrompt(chapter: NovelChapter): string {
  const langHint =
    chapter.content.length > 0 && detectLanguage(chapter.content.slice(0, 200)) !== 'en'
      ? ' (respond in the same language as the source text)'
      : ''

  return [
    `Convert the following novel chapter into a comic-drama script.${langHint}`,
    '',
    `Chapter: "${chapter.title}"`,
    '',
    chapter.content.slice(0, 8000), // Truncate to fit context window
    '',
    'Produce a structured comic script with scenes and panels. Each panel should include:',
    '- Scene description (visual)',
    '- Character actions and expressions',
    '- Dialogue (speech, thought, narration)',
    '- Suggested shot type (close_up, medium, long, etc.)',
    '- Emotion / mood'
  ].join('\n')
}
