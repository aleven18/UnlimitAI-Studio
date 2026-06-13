/**
 * @file Comic API Service — unified API surface for the comic-drama pipeline.
 *
 * Orchestrates existing services into a single facade. Each function calls
 * the corresponding service and returns a typed result. `apiFullPipeline`
 * combines all steps into a one-shot flow (service-layer equivalent of
 * QuickGenerate).
 */

import { loggerService } from '@logger'
import { generateScript } from './scriptGenerator'
import { splitStoryboard } from './storyboardSplitter'
import { extractCharacters } from './characterExtractor'
import { generateImage, type ImageGenerationResult } from './imageGenerator'
import type { Model, Provider } from '@renderer/types'
import type { ScriptContent, StoryboardPanel, CharacterProfile } from '@shared/data/types/comicDrama'
import type { RenderedPage } from './layoutEngine'
import type { SubtitleCue } from './subtitleService'

const logger = loggerService.withContext('ComicApiService')

// ---------------------------------------------------------------------------
// Pipeline model/provider resolution
// ---------------------------------------------------------------------------

interface PipelineContext {
  textModel: Model
  textProvider: Provider
  imageModel: Model
  imageProvider: Provider
}

// ---------------------------------------------------------------------------
// Individual API functions
// ---------------------------------------------------------------------------

/**
 * Generate a structured comic script from a text input.
 */
export async function apiGenerateScript(
  input: string,
  genre: string,
  model: Model,
  provider: Provider
): Promise<ScriptContent> {
  logger.info('API: generateScript', { inputLength: input.length, genre })

  const prompt = genre ? `${input}\n\nGenre: ${genre}` : input
  return generateScript(prompt, model, provider)
}

/**
 * Split a script into flat storyboard panels.
 */
export async function apiSplitStoryboard(script: ScriptContent): Promise<StoryboardPanel[]> {
  logger.info('API: splitStoryboard', { actCount: script.acts.length })
  return splitStoryboard(script)
}

/**
 * Extract enriched character profiles from a script.
 */
export async function apiExtractCharacters(
  script: ScriptContent,
  model: Model,
  provider: Provider
): Promise<CharacterProfile[]> {
  logger.info('API: extractCharacters')
  return extractCharacters(script, model, provider)
}

/**
 * Generate an image for a single panel with character reference consistency.
 */
export async function apiGenerateImage(
  panel: StoryboardPanel,
  characters: CharacterProfile[],
  stylePresetId: string,
  referenceImages?: Map<string, string[]>,
  model?: Model,
  provider?: Provider
): Promise<ImageGenerationResult> {
  logger.info('API: generateImage', { panelSeq: panel.sequence, charCount: characters.length })

  const promptParts = [
    panel.sceneDescription,
    panel.characters.map((c) => `${c.characterId} ${c.action ?? ''} ${c.expression ?? ''}`).join(', '),
    panel.emotion ? `Mood: ${panel.emotion}` : '',
    `Style: ${stylePresetId}`
  ].filter(Boolean)

  // Attach first available character reference image if present
  let imageReference: { imageFileId: string; type: 'FACE' | 'BODY' | 'STYLE'; weight: number } | undefined

  if (referenceImages && referenceImages.size > 0) {
    const firstEntry = referenceImages.entries().next().value
    if (firstEntry) {
      const [, imgs] = firstEntry
      if (imgs.length > 0) {
        imageReference = {
          imageFileId: imgs[0],
          type: 'FACE',
          weight: 0.8
        }
      }
    }
  }

  return generateImage({
    prompt: promptParts.join('. '),
    width: 1024,
    height: 1024,
    imageReference,
    modelId: model?.id,
    providerId: provider?.id
  })
}

/**
 * Compose panels into rendered comic pages using a layout template.
 *
 * Delegates to the layout engine — this is a thin orchestration layer.
 */
export async function apiComposePage(
  panels: StoryboardPanel[],
  panelImages: Map<string, string>,
  templateId: string
): Promise<RenderedPage[]> {
  logger.info('API: composePage', { panelCount: panels.length, templateId })

  // Dynamic import to avoid circular dependency at module level
  const { renderPage, suggestLayout } = await import('./layoutEngine')

  const template = suggestLayout(panels.length)
  if (!template) {
    throw new Error(`No suitable layout template found for ${panels.length} panels`)
  }

  // Build panelImages array matching slot indices
  const pages: RenderedPage[] = []
  let panelOffset = 0

  while (panelOffset < panels.length) {
    const slotCount = Math.min(template.slots.length, panels.length - panelOffset)

    // Load images for each slot as data URLs
    const panelImageArray: Array<{ dataUrl: string; width: number; height: number } | null> = []

    for (let i = 0; i < slotCount; i++) {
      const imageUrl = panelImages.get(`panel_${panelOffset + i}`) ?? panelImages.get(String(panelOffset + i))
      if (imageUrl) {
        try {
          // Convert URL to data URL via canvas
          const img = new Image()
          img.crossOrigin = 'anonymous'
          await new Promise<void>((resolve) => {
            img.onload = () => resolve()
            img.onerror = () => resolve()
            img.src = imageUrl
          })
          if (img.naturalWidth > 0) {
            const c = document.createElement('canvas')
            c.width = img.naturalWidth
            c.height = img.naturalHeight
            c.getContext('2d')!.drawImage(img, 0, 0)
            panelImageArray.push({
              dataUrl: c.toDataURL('image/png'),
              width: img.naturalWidth,
              height: img.naturalHeight
            })
          } else {
            panelImageArray.push(null)
          }
        } catch {
          panelImageArray.push(null)
        }
      } else {
        panelImageArray.push(null)
      }
    }

    // Pad with nulls to match template slot count
    while (panelImageArray.length < template.slots.length) {
      panelImageArray.push(null)
    }

    const page = await renderPage({ template, panelImages: panelImageArray })
    pages.push(page)
    panelOffset += slotCount
  }

  logger.info('Page composition complete', { pageCount: pages.length })
  return pages
}

/**
 * Render a video from frames with optional audio and subtitles.
 */
export async function apiRenderVideo(
  frames: Array<{
    imageUrl: string
    durationMs: number
    transition?: { type: 'fade' | 'slide' | 'zoom' | 'dissolve' | 'wipe' | 'flash'; durationMs: number }
  }>,
  audio?: Blob,
  subtitles?: SubtitleCue[]
): Promise<Blob> {
  logger.info('API: renderVideo', { frameCount: frames.length, hasAudio: !!audio, hasSubtitles: !!subtitles })

  const { renderVideo } = await import('./videoRenderer')

  return renderVideo({
    frames: frames.map((f) => ({
      image: f.imageUrl,
      durationMs: f.durationMs,
      transition: f.transition
    })),
    audioBlob: audio,
    subtitleCues: subtitles
  })
}

// ---------------------------------------------------------------------------
// Full pipeline
// ---------------------------------------------------------------------------

export interface FullPipelineResult {
  script: ScriptContent
  panels: StoryboardPanel[]
  characters: CharacterProfile[]
  images: Map<string, ImageGenerationResult>
  pages?: RenderedPage[]
  video?: Blob
}

/**
 * One-shot full pipeline: idea → script → storyboard → characters → images → pages/video.
 *
 * This is the service-layer equivalent of the QuickGenerate UI flow.
 */
export async function apiFullPipeline(
  input: string,
  stylePresetId: string,
  ctx: PipelineContext,
  options?: {
    genre?: string
    targetFormat?: 'comic' | 'video' | 'both'
  }
): Promise<FullPipelineResult> {
  const genre = options?.genre
  const targetFormat = options?.targetFormat ?? 'comic'

  logger.info('API: fullPipeline starting', { genre, targetFormat })

  // Step 1: Generate script
  const script = await apiGenerateScript(input, genre ?? '', ctx.textModel, ctx.textProvider)

  // Step 2: Split storyboard
  const panels = await apiSplitStoryboard(script)

  // Step 3: Extract characters
  const characters = await apiExtractCharacters(script, ctx.textModel, ctx.textProvider)

  // Step 4: Generate images (sequential to respect rate limits)
  const images = new Map<string, ImageGenerationResult>()

  for (const panel of panels) {
    const result = await apiGenerateImage(
      panel,
      characters,
      stylePresetId,
      undefined,
      ctx.imageModel,
      ctx.imageProvider
    )
    images.set(String(panel.sequence), result)
  }

  // Step 5: Build panel image map
  const panelImages = new Map<string, string>()
  for (const [seq, result] of images) {
    if (result.imageUrl) {
      panelImages.set(seq, result.imageUrl)
    }
  }

  // Step 6: Compose pages and/or render video
  let pages: RenderedPage[] | undefined
  let video: Blob | undefined

  if (targetFormat === 'comic' || targetFormat === 'both') {
    try {
      pages = await apiComposePage(panels, panelImages, 'default')
    } catch (err) {
      logger.error('Page composition failed', err as Error)
    }
  }

  if (targetFormat === 'video' || targetFormat === 'both') {
    try {
      const frames = panels
        .map((p) => ({
          imageUrl: panelImages.get(String(p.sequence)) ?? '',
          durationMs: 3000,
          transition: undefined
        }))
        .filter((f) => f.imageUrl)

      if (frames.length > 0) {
        video = await apiRenderVideo(frames)
      }
    } catch (err) {
      logger.error('Video rendering failed', err as Error)
    }
  }

  logger.info('Full pipeline complete', {
    panelCount: panels.length,
    imageCount: images.size,
    pageCount: pages?.length,
    hasVideo: !!video
  })

  return { script, panels, characters, images, pages, video }
}
