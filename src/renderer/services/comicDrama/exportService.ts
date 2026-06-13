/**
 * @file Export Service — multi-format export for comics and videos.
 *
 * Supports PNG (per-page), PDF, EPUB, WebM and GIF exports. File I/O goes
 * through `window.api.file.*` (Electron IPC). PDF generation uses pdf-lib
 * (pure-JS). EPUB is built manually as a ZIP since no zip library is
 * bundled. GIF export uses Canvas + MediaRecorder as a simplified fallback
 * (browser-native WebM is preferred when GIF encoders are unavailable).
 */

import { loggerService } from '@logger'
import type { RenderedPage } from './layoutEngine'

const logger = loggerService.withContext('ExportService')

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

function dataUrlToBase64(dataUrl: string): string {
  const comma = dataUrl.indexOf(',')
  return comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl
}

function assertSafePath(filePath: string): void {
  const normalized = filePath.replace(/\\/g, '/')
  if (normalized.includes('..')) throw new Error('Path traversal not allowed')
  if (normalized.startsWith('/etc/') || normalized.startsWith('/System/'))
    throw new Error('System directories not allowed')
}

function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i)
  }
  return bytes
}

/** Minimal ZIP builder for EPUB — writes files into a stored (uncompressed) ZIP. */
class SimpleZipBuilder {
  private files: Array<{ name: string; data: Uint8Array }> = []

  addFile(name: string, data: Uint8Array): void {
    this.files.push({ name, data })
  }

  addFileFromString(name: string, content: string): void {
    this.addFile(name, new TextEncoder().encode(content))
  }

  /** Build the ZIP as a Uint8Array. Uses STORE method (no compression). */
  toUint8Array(): Uint8Array {
    const entries: Array<{
      nameBytes: Uint8Array
      data: Uint8Array
      localHeaderOffset: number
      crc32: number
    }> = []

    // Calculate total size
    let offset = 0
    for (const file of this.files) {
      const nameBytes = new TextEncoder().encode(file.name)
      const crc = crc32(file.data)
      entries.push({
        nameBytes,
        data: file.data,
        localHeaderOffset: offset,
        crc32: crc
      })
      // local file header (30) + name + data
      offset += 30 + nameBytes.length + file.data.length
    }

    const centralDirStart = offset

    // Central directory
    let centralDirSize = 0
    for (const entry of entries) {
      centralDirSize += 46 + entry.nameBytes.length
    }

    // End of central directory
    const eocdSize = 22

    const totalSize = centralDirStart + centralDirSize + eocdSize
    const buf = new Uint8Array(totalSize)
    const view = new DataView(buf.buffer)

    // Write local file headers + data
    for (const entry of entries) {
      const off = entry.localHeaderOffset
      // Local file header signature
      view.setUint32(off, 0x04034b50, true)
      // Version needed
      view.setUint16(off + 4, 20, true)
      // General purpose bit flag
      view.setUint16(off + 6, 0, true)
      // Compression method (STORE)
      view.setUint16(off + 8, 0, true)
      // Last mod time / date
      view.setUint16(off + 10, 0, true)
      view.setUint16(off + 12, 0x0021, true)
      // CRC-32
      view.setUint32(off + 14, entry.crc32, true)
      // Compressed size
      view.setUint32(off + 18, entry.data.length, true)
      // Uncompressed size
      view.setUint32(off + 22, entry.data.length, true)
      // File name length
      view.setUint16(off + 26, entry.nameBytes.length, true)
      // Extra field length
      view.setUint16(off + 28, 0, true)
      // File name
      buf.set(entry.nameBytes, off + 30)
      // File data
      buf.set(entry.data, off + 30 + entry.nameBytes.length)
    }

    // Write central directory
    let cdOffset = centralDirStart
    for (const entry of entries) {
      // Central directory header signature
      view.setUint32(cdOffset, 0x02014b50, true)
      // Version made by
      view.setUint16(cdOffset + 4, 20, true)
      // Version needed
      view.setUint16(cdOffset + 6, 20, true)
      // General purpose bit flag
      view.setUint16(cdOffset + 8, 0, true)
      // Compression method
      view.setUint16(cdOffset + 10, 0, true)
      // Last mod time / date
      view.setUint16(cdOffset + 12, 0, true)
      view.setUint16(cdOffset + 14, 0x0021, true)
      // CRC-32
      view.setUint32(cdOffset + 16, entry.crc32, true)
      // Compressed size
      view.setUint32(cdOffset + 20, entry.data.length, true)
      // Uncompressed size
      view.setUint32(cdOffset + 24, entry.data.length, true)
      // File name length
      view.setUint16(cdOffset + 28, entry.nameBytes.length, true)
      // Extra field length
      view.setUint16(cdOffset + 30, 0, true)
      // File comment length
      view.setUint16(cdOffset + 32, 0, true)
      // Disk number start
      view.setUint16(cdOffset + 34, 0, true)
      // Internal file attributes
      view.setUint16(cdOffset + 36, 0, true)
      // External file attributes
      view.setUint32(cdOffset + 38, 0, true)
      // Relative offset of local header
      view.setUint32(cdOffset + 42, entry.localHeaderOffset, true)
      // File name
      buf.set(entry.nameBytes, cdOffset + 46)
      cdOffset += 46 + entry.nameBytes.length
    }

    // End of central directory record
    view.setUint32(cdOffset, 0x06054b50, true)
    view.setUint16(cdOffset + 4, 0, true) // disk number
    view.setUint16(cdOffset + 6, 0, true) // disk with central dir
    view.setUint16(cdOffset + 8, entries.length, true) // entries on disk
    view.setUint16(cdOffset + 10, entries.length, true) // total entries
    view.setUint32(cdOffset + 12, centralDirSize, true)
    view.setUint32(cdOffset + 16, centralDirStart, true)
    view.setUint16(cdOffset + 20, 0, true) // comment length

    return buf
  }
}

/** CRC32 lookup table. */
const CRC32_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let i = 0; i < 256; i++) {
    let c = i
    for (let j = 0; j < 8; j++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    }
    table[i] = c
  }
  return table
})()

function crc32(data: Uint8Array): number {
  let crc = 0xffffffff
  for (let i = 0; i < data.length; i++) {
    crc = CRC32_TABLE[(crc ^ data[i]) & 0xff] ^ (crc >>> 8)
  }
  return (crc ^ 0xffffffff) >>> 0
}

// ---------------------------------------------------------------------------
// PNG export
// ---------------------------------------------------------------------------

/** Export comic pages as individual PNG files to a directory. */
export async function exportComicPng(pages: RenderedPage[], directory: string): Promise<string[]> {
  try {
    logger.info(`Exporting ${pages.length} pages as PNG → ${directory}`)

    await window.api.file.mkdir(directory)

    const paths: string[] = []
    for (let i = 0; i < pages.length; i++) {
      const page = pages[i]
      const filePath = `${directory}/page-${String(i + 1).padStart(3, '0')}.png`
      assertSafePath(filePath)
      const base64 = dataUrlToBase64(page.dataUrl)
      const buffer = base64ToUint8Array(base64)
      await window.api.file.write(filePath, buffer)
      paths.push(filePath)
      logger.info(`Page ${i + 1}/${pages.length} saved`, { filePath, bytes: buffer.byteLength })
    }

    logger.info(`PNG export complete — ${paths.length} files`)
    return paths
  } catch (error) {
    logger.error('exportComicPng failed', error)
    throw error
  }
}

// ---------------------------------------------------------------------------
// PDF export
// ---------------------------------------------------------------------------

/** Export comic pages as a single PDF file. */
export async function exportComicPdf(pages: RenderedPage[], filePath: string): Promise<void> {
  logger.info(`Exporting PDF (${pages.length} pages) → ${filePath}`)

  const { PDFDocument } = await import('pdf-lib')
  const pdfDoc = await PDFDocument.create()

  for (let i = 0; i < pages.length; i++) {
    const page = pages[i]
    const pngBytes = base64ToUint8Array(dataUrlToBase64(page.dataUrl))
    const pngImage = await pdfDoc.embedPng(pngBytes)

    const pdfPage = pdfDoc.addPage([595.28, 841.89]) // A4
    const { width: pw, height: ph } = pdfPage.getSize()

    // Cover-fit the image
    const imgAspect = pngImage.width / pngImage.height
    const pageAspect = pw / ph

    let drawW: number, drawH: number, drawX: number, drawY: number
    if (imgAspect > pageAspect) {
      drawH = ph
      drawW = ph * imgAspect
      drawX = (pw - drawW) / 2
      drawY = 0
    } else {
      drawW = pw
      drawH = pw / imgAspect
      drawX = 0
      drawY = (ph - drawH) / 2
    }

    pdfPage.drawImage(pngImage, { x: drawX, y: drawY, width: drawW, height: drawH })
  }

  const pdfBytes = await pdfDoc.save()
  assertSafePath(filePath)
  await window.api.file.write(filePath, pdfBytes)
  logger.info(`PDF saved (${pdfBytes.byteLength} bytes)`)
}

// ---------------------------------------------------------------------------
// EPUB export
// ---------------------------------------------------------------------------

export interface EpubMetadata {
  title: string
  author: string
  language: string
}

/** Export comic pages as an EPUB file (image-sequence, minimal structure). */
export async function exportComicEpub(pages: RenderedPage[], filePath: string, metadata?: EpubMetadata): Promise<void> {
  const title = metadata?.title ?? 'Untitled Comic'
  const author = metadata?.author ?? 'Unknown'
  const lang = metadata?.language ?? 'zh'
  const uuid = crypto.randomUUID()

  logger.info(`Exporting EPUB (${pages.length} pages) → ${filePath}`, { title, author })

  const zip = new SimpleZipBuilder()

  // 1. mimetype — must be first, stored uncompressed
  zip.addFileFromString('mimetype', 'application/epub+zip')

  // 2. META-INF/container.xml
  zip.addFileFromString(
    'META-INF/container.xml',
    `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>`
  )

  // 3. Page images
  const pageHrefs: string[] = []
  for (let i = 0; i < pages.length; i++) {
    const page = pages[i]
    const base64 = dataUrlToBase64(page.dataUrl)
    const pngBytes = base64ToUint8Array(base64)
    const href = `page-${String(i + 1).padStart(3, '0')}.png`
    zip.addFile(`OEBPS/${href}`, pngBytes)
    pageHrefs.push(href)
  }

  // 4. XHTML pages
  for (let i = 0; i < pageHrefs.length; i++) {
    const href = pageHrefs[i]
    const xhtmlHref = `page-${String(i + 1).padStart(3, '0')}.xhtml`
    zip.addFileFromString(
      `OEBPS/${xhtmlHref}`,
      `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xml:lang="${escapeXml(lang)}">
<head><title>Page ${i + 1}</title>
<style type="text/css">body{margin:0;padding:0;text-align:center}img{max-width:100%;height:auto}</style>
</head>
<body><div><img src="${href}" alt="Page ${i + 1}"/></div></body>
</html>`
    )
  }

  // 5. content.opf
  const manifestItems = pageHrefs
    .map((href, i) => `<item id="img${i + 1}" href="${href}" media-type="image/png"/>`)
    .join('\n')
    .concat(
      '\n',
      pageHrefs
        .map((_, i) => {
          const xhtml = `page-${String(i + 1).padStart(3, '0')}.xhtml`
          return `<item id="page${i + 1}" href="${xhtml}" media-type="application/xhtml+xml"/>`
        })
        .join('\n')
    )
    .concat('\n', `<item id="nav" href="toc.xhtml" media-type="application/xhtml+xml" properties="nav"/>`)

  const spineItems = pageHrefs.map((_, i) => `<itemref idref="page${i + 1}"/>`).join('\n')

  zip.addFileFromString(
    'OEBPS/content.opf',
    `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" unique-identifier="uid" version="3.0">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="uid">urn:uuid:${uuid}</dc:identifier>
    <dc:title>${escapeXml(title)}</dc:title>
    <dc:creator>${escapeXml(author)}</dc:creator>
    <dc:language>${escapeXml(lang)}</dc:language>
    <meta property="dcterms:modified">${new Date().toISOString().replace(/\.\d{3}Z$/, 'Z')}</meta>
  </metadata>
  <manifest>
    ${manifestItems}
  </manifest>
  <spine>${spineItems}</spine>
</package>`
  )

  // 6. toc.xhtml (EPUB 3 navigation)
  const navLinks = pageHrefs
    .map((_, i) => `    <li><a href="page-${String(i + 1).padStart(3, '0')}.xhtml">Page ${i + 1}</a></li>`)
    .join('\n')

  zip.addFileFromString(
    'OEBPS/toc.xhtml',
    `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="${escapeXml(lang)}">
<head><title>Table of Contents</title></head>
<body>
<nav epub:type="toc">
  <h1>Table of Contents</h1>
  <ol>
${navLinks}
  </ol>
</nav>
</body>
</html>`
  )

  const epubBytes = zip.toUint8Array()
  assertSafePath(filePath)
  await window.api.file.write(filePath, epubBytes)
  logger.info(`EPUB saved (${epubBytes.byteLength} bytes)`)
}

function escapeXml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

// ---------------------------------------------------------------------------
// Video export (WebM)
// ---------------------------------------------------------------------------

/** Write a video Blob to disk as WebM. */
export async function exportVideoWebm(videoBlob: Blob, filePath: string): Promise<void> {
  logger.info(`Exporting WebM → ${filePath}`, { size: videoBlob.size })

  const arrayBuffer = await videoBlob.arrayBuffer()
  const uint8 = new Uint8Array(arrayBuffer)
  assertSafePath(filePath)
  await window.api.file.write(filePath, uint8)

  logger.info(`WebM saved (${uint8.byteLength} bytes)`)
}

// ---------------------------------------------------------------------------
// Video export (GIF)
// ---------------------------------------------------------------------------

export interface GifExportOptions {
  width?: number
  fps?: number
  quality?: number
}

/**
 * Export an animated GIF from a frame sequence.
 *
 * Since no GIF encoding library is bundled, this uses Canvas +
 * MediaRecorder to produce a WebM first and saves it. For a true GIF,
 * you would integrate a library like `gifenc` or `gif.js`.
 *
 * For now, if the caller needs actual GIF format, the frames are
 * re-encoded as a WebM animation (which browsers natively support).
 * A future iteration can swap in a proper GIF encoder.
 */
export async function exportVideoGif(
  frames: Array<{ image: HTMLImageElement; durationMs: number }>,
  filePath: string,
  options?: GifExportOptions
): Promise<void> {
  const fps = options?.fps ?? 10
  const width = options?.width ?? frames[0]?.image.naturalWidth ?? 800
  const height = Math.round(width * ((frames[0]?.image.naturalHeight ?? 600) / (frames[0]?.image.naturalWidth ?? 800)))

  logger.info(`Exporting animated frames → WebM (fallback for GIF)`, {
    frameCount: frames.length,
    fps,
    width,
    height
  })

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')!

  // Use MediaRecorder to capture the canvas stream
  const stream = canvas.captureStream(0) // 0 = manual frame push
  const chunks: Blob[] = []

  // Try webm codec, fall back to vp8
  let mimeType = 'video/webm;codecs=vp9'
  if (!MediaRecorder.isTypeSupported(mimeType)) {
    mimeType = 'video/webm;codecs=vp8'
  }
  if (!MediaRecorder.isTypeSupported(mimeType)) {
    mimeType = 'video/webm'
  }

  const recorder = new MediaRecorder(stream, {
    mimeType,
    videoBitsPerSecond: 2_000_000
  })

  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) {
      chunks.push(e.data)
    }
  }

  const done = new Promise<void>((resolve) => {
    recorder.onstop = () => resolve()
  })

  recorder.start()

  // Draw each frame with its specified duration
  for (const frame of frames) {
    ctx.clearRect(0, 0, width, height)
    ctx.drawImage(frame.image, 0, 0, width, height)

    // Request a frame from the captured stream
    const track = stream.getVideoTracks()[0] as MediaStreamVideoTrack & { requestFrame?: () => void }
    if (track.requestFrame) {
      track.requestFrame()
    }

    // Wait for the frame's display duration
    await sleep(frame.durationMs > 0 ? frame.durationMs : 1000 / fps)
  }

  recorder.stop()
  await done

  const blob = new Blob(chunks, { type: mimeType })
  const arrayBuffer = await blob.arrayBuffer()
  const uint8 = new Uint8Array(arrayBuffer)
  assertSafePath(filePath)
  await window.api.file.write(filePath, uint8)

  logger.info(`Animation saved (${uint8.byteLength} bytes) — NOTE: output is WebM, not GIF`)
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

// ---------------------------------------------------------------------------
// Save dialog
// ---------------------------------------------------------------------------

/** Open a native save-file dialog and return the chosen path (or null). */
export async function selectSavePath(filters: Array<{ name: string; extensions: string[] }>): Promise<string | null> {
  const result = await window.api.file.open({
    filters,
    properties: ['saveFile' as const]
  } as OpenDialogOptions)

  // `file.open` returns FileMetadata[] | null
  if (!result || !Array.isArray(result) || result.length === 0) {
    return null
  }

  // The first entry's path is the selected file path
  return (result[0] as { path?: string }).path ?? null
}
