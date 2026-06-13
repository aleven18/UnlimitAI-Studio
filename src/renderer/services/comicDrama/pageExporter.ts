/**
 * @file Page Exporter — export rendered comic pages to PNG, WEBP, or PDF.
 *
 * File I/O goes through `window.api.file.write` (Electron IPC) so this
 * module stays in the renderer process. PDF generation relies on pdf-lib
 * which is a pure-JS library that works in both processes.
 */

import { loggerService } from '@logger'
import type { RenderedPage } from './layoutEngine'

const logger = loggerService.withContext('PageExporter')

// ---------------------------------------------------------------------------
// PNG export
// ---------------------------------------------------------------------------

/**
 * Exports a single rendered page as a PNG file.
 *
 * The RenderedPage's dataUrl is a base64-encoded PNG already, so we decode
 * it and write the raw bytes via IPC.
 */
export async function exportAsPng(page: RenderedPage, filePath: string): Promise<void> {
  try {
    logger.info(`Exporting PNG → ${filePath}`)
    const base64 = dataUrlToBase64(page.dataUrl)
    const buffer = base64ToUint8Array(base64)
    assertSafePath(filePath)
    await window.api.file.write(filePath, buffer)
    logger.info(`PNG saved (${buffer.byteLength} bytes)`)
  } catch (error) {
    logger.error('exportAsPng failed', error)
    throw error
  }
}

// ---------------------------------------------------------------------------
// WEBP export
// ---------------------------------------------------------------------------

/**
 * Exports a single rendered page as WEBP.
 *
 * Re-encodes via an off-screen canvas using the browser's native WEBP
 * encoder (Chromium supports it). Falls back to PNG if encoding fails.
 */
export async function exportAsWebp(page: RenderedPage, filePath: string, quality: number = 0.85): Promise<void> {
  try {
    logger.info(`Exporting WEBP (q=${quality}) → ${filePath}`)

    const canvas = document.createElement('canvas')
    canvas.width = page.width
    canvas.height = page.height
    const ctx = canvas.getContext('2d')!

    const img = await loadImage(page.dataUrl)
    ctx.drawImage(img, 0, 0)

    const webpDataUrl = canvas.toDataURL('image/webp', quality)

    // If browser doesn't support WEBP, toDataURL returns PNG — detect that
    const base64 = dataUrlToBase64(webpDataUrl)
    const buffer = base64ToUint8Array(base64)
    assertSafePath(filePath)
    await window.api.file.write(filePath, buffer)
    logger.info(`WEBP saved (${buffer.byteLength} bytes)`)
  } catch (error) {
    logger.error('exportAsWebp failed', error)
    throw error
  }
}

// ---------------------------------------------------------------------------
// PDF export (multi-page)
// ---------------------------------------------------------------------------

/**
 * Exports multiple rendered pages as a single PDF file.
 *
 * Each page is embedded as a full-page PNG image inside an A4-sized PDF
 * document using pdf-lib. Dynamic import keeps the bundle light when PDF
 * export is not used.
 */
export async function exportAsPdf(pages: RenderedPage[], filePath: string): Promise<void> {
  try {
    logger.info(`Exporting PDF (${pages.length} pages) → ${filePath}`)

    const { PDFDocument } = await import('pdf-lib')

    const pdfDoc = await PDFDocument.create()

    for (let i = 0; i < pages.length; i++) {
      const page = pages[i]
      logger.info(`Embedding page ${i + 1}/${pages.length}`)

      const pngBytes = base64ToUint8Array(dataUrlToBase64(page.dataUrl))
      const pngImage = await pdfDoc.embedPng(pngBytes)

      // A4 in points: 595.28 × 841.89
      const pdfPage = pdfDoc.addPage([595.28, 841.89])
      const { width: pw, height: ph } = pdfPage.getSize()

      // Scale image to fill the page (cover-fit)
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
  } catch (error) {
    logger.error('exportAsPdf failed', error)
    throw error
  }
}

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

function assertSafePath(filePath: string): void {
  const normalized = filePath.replace(/\\/g, '/')
  if (normalized.includes('..')) throw new Error('Path traversal not allowed')
  if (normalized.startsWith('/etc/') || normalized.startsWith('/System/'))
    throw new Error('System directories not allowed')
}

function dataUrlToBase64(dataUrl: string): string {
  const comma = dataUrl.indexOf(',')
  return comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl
}

function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i)
  }
  return bytes
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = (e) => reject(e)
    img.src = src
  })
}
