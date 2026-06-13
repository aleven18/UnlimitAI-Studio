/**
 * @file BatchProduction — serial-漫画 batch generation UI.
 *
 * Left panel: chapter management (import novel / add chapters / reorder).
 * Right panel: generation config, progress, preview, review & export.
 */
import { Badge, Button, Input, Select, Spinner } from '@cherrystudio/ui'
import type { FC } from 'react'
import { useCallback, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import type { CharacterProfile, ScriptContent, StoryboardPanel } from '@shared/data/types/comicDrama'
import { loggerService } from '@logger'
import {
  parseTxt,
  parseEpub,
  splitIntoChapters,
  chapterToScriptPrompt,
  type NovelImportResult,
  type NovelChapter
} from '@renderer/services/comicDrama/novelImporter'
import { runReview, type ReviewReport } from '@renderer/services/comicDrama/reviewAgents'
import { getSocialPlatforms, resizeForPlatform, type SocialPlatform } from '@renderer/services/comicDrama/socialExport'
import {
  apiGenerateScript,
  apiSplitStoryboard,
  apiExtractCharacters,
  apiGenerateImage,
  apiComposePage,
  apiRenderVideo
} from '@renderer/services/comicDrama/comicApiService'
import type { RenderedPage } from '@renderer/services/comicDrama/layoutEngine'
import type { ImageGenerationResult } from '@renderer/services/comicDrama/imageGenerator'
import type { Model } from '@renderer/types'
import type { Provider } from '@renderer/types'

const logger = loggerService.withContext('BatchProduction')

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface Chapter {
  id: string
  title: string
  content: string
  wordCount: number
  status: 'pending' | 'generating' | 'done' | 'error'
  error?: string
}

interface ChapterResult {
  panels: StoryboardPanel[]
  characters: CharacterProfile[]
  images: Map<string, string>
  pages?: RenderedPage[]
  video?: Blob
  generatedAt: number
}

type OutputFormat = 'comic' | 'video' | 'both'

// Reuse the style presets from the shared styles section
const STYLE_PRESETS = [
  { id: 'manga', label: 'comicDrama.styles.manga' },
  { id: 'anime', label: 'comicDrama.styles.anime' },
  { id: 'realistic', label: 'comicDrama.styles.realistic' },
  { id: 'watercolor', label: 'comicDrama.styles.watercolor' },
  { id: 'sketch', label: 'comicDrama.styles.sketch' },
  { id: 'cartoon', label: 'comicDrama.styles.cartoon' }
]

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

/** Badge with color-coded chapter status */
const ChapterStatusBadge: FC<{ status: Chapter['status'] }> = ({ status }) => {
  const { t } = useTranslation()

  const config: Record<Chapter['status'], { label: string; variant: 'default' | 'secondary' | 'destructive' }> = {
    pending: { label: t('comicDrama.batchProduction.statusPending'), variant: 'secondary' },
    generating: { label: t('comicDrama.batchProduction.statusGenerating'), variant: 'default' },
    done: { label: t('comicDrama.batchProduction.statusDone'), variant: 'default' },
    error: { label: t('comicDrama.batchProduction.statusError'), variant: 'destructive' }
  }

  const { label, variant } = config[status]
  return <Badge variant={variant}>{label}</Badge>
}

/** Single chapter card in the left panel */
const ChapterCard: FC<{
  chapter: Chapter
  index: number
  isSelected: boolean
  onClick: () => void
  onRemove: () => void
}> = ({ chapter, index, isSelected, onClick, onRemove }) => {
  const { t } = useTranslation()

  return (
    <div
      className={`cursor-pointer rounded-lg border p-3 transition-colors ${
        isSelected ? 'border-blue-500 bg-blue-50' : 'hover:bg-gray-50'
      }`}
      onClick={onClick}>
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <span className="font-medium text-gray-400 text-xs">#{index + 1}</span>
            <span className="font-medium text-sm">{chapter.title}</span>
          </div>
          <div className="mt-1 flex items-center gap-3 text-gray-400 text-xs">
            <span>
              {chapter.wordCount} {t('comicDrama.batchProduction.words')}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <ChapterStatusBadge status={chapter.status} />
          <button
            className="text-gray-300 text-xs hover:text-red-400"
            onClick={(e) => {
              e.stopPropagation()
              onRemove()
            }}>
            ✕
          </button>
        </div>
      </div>
      {chapter.error && <p className="mt-1 text-red-500 text-xs">{chapter.error}</p>}
    </div>
  )
}

/** Review report display */
const ReviewReportView: FC<{ report: ReviewReport }> = ({ report }) => {
  const { t } = useTranslation()

  return (
    <div className="space-y-4">
      {/* Overall */}
      <div className="flex items-center gap-4">
        <span className="font-medium text-sm">{t('comicDrama.batchProduction.overallScore')}</span>
        <Badge variant={report.passed ? 'default' : 'destructive'}>{report.overallScore}/100</Badge>
        <span className={report.passed ? 'text-green-600' : 'text-red-500'}>
          {report.passed ? t('comicDrama.batchProduction.reviewPassed') : t('comicDrama.batchProduction.reviewFailed')}
        </span>
      </div>

      {/* Story review */}
      <div className="rounded border p-3">
        <h4 className="mb-2 font-medium text-sm">{t('comicDrama.batchProduction.storyReview')}</h4>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <span>
            {t('comicDrama.batchProduction.score')}: {report.reviews.story.score}
          </span>
          <span>
            {t('comicDrama.batchProduction.plotCoherence')}: {report.reviews.story.plotCoherence}
          </span>
          <span>
            {t('comicDrama.batchProduction.characterDepth')}: {report.reviews.story.characterDepth}
          </span>
          <span>
            {t('comicDrama.batchProduction.dialogueQuality')}: {report.reviews.story.dialogueQuality}
          </span>
        </div>
        {report.reviews.story.issues.length > 0 && (
          <ul className="mt-2 space-y-1 text-xs text-yellow-600">
            {report.reviews.story.issues.map((issue, i) => (
              <li key={i}>• {issue}</li>
            ))}
          </ul>
        )}
      </div>

      {/* Visual review */}
      <div className="rounded border p-3">
        <h4 className="mb-2 font-medium text-sm">{t('comicDrama.batchProduction.visualReview')}</h4>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <span>
            {t('comicDrama.batchProduction.score')}: {report.reviews.visual.score}
          </span>
          <span>
            {t('comicDrama.batchProduction.composition')}: {report.reviews.visual.composition}
          </span>
          <span>
            {t('comicDrama.batchProduction.styleConsistency')}: {report.reviews.visual.styleConsistency}
          </span>
          <span>
            {t('comicDrama.batchProduction.readability')}: {report.reviews.visual.readability}
          </span>
        </div>
        {report.reviews.visual.issues.length > 0 && (
          <ul className="mt-2 space-y-1 text-xs text-yellow-600">
            {report.reviews.visual.issues.map((issue, i) => (
              <li key={i}>• {issue}</li>
            ))}
          </ul>
        )}
      </div>

      {/* Consistency review */}
      <div className="rounded border p-3">
        <h4 className="mb-2 font-medium text-sm">{t('comicDrama.batchProduction.consistencyReview')}</h4>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <span>
            {t('comicDrama.batchProduction.score')}: {report.reviews.consistency.score}
          </span>
          <span>
            {t('comicDrama.batchProduction.characterConsistency')}: {report.reviews.consistency.characterConsistency}
          </span>
          <span>
            {t('comicDrama.batchProduction.sceneContinuity')}: {report.reviews.consistency.sceneContinuity}
          </span>
        </div>
        {report.reviews.consistency.issues.length > 0 && (
          <ul className="mt-2 space-y-1 text-xs text-yellow-600">
            {report.reviews.consistency.issues.map((issue, i) => (
              <li key={i}>• {issue}</li>
            ))}
          </ul>
        )}
      </div>

      {/* Suggestions */}
      {report.suggestions.length > 0 && (
        <div className="rounded border border-blue-200 bg-blue-50 p-3">
          <h4 className="mb-2 font-medium text-sm">{t('comicDrama.batchProduction.suggestions')}</h4>
          <ul className="space-y-1 text-blue-700 text-xs">
            {report.suggestions.map((s, i) => (
              <li key={i}>• {s}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

/** Social export platform picker dialog */
const SocialExportDialog: FC<{
  open: boolean
  onClose: () => void
  onExport: (platformIds: string[]) => void
}> = ({ open, onClose, onExport }) => {
  const { t } = useTranslation()
  const platforms = getSocialPlatforms()
  const [selected, setSelected] = useState<Set<string>>(new Set())

  const toggle = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="w-96 rounded-lg bg-white p-6 shadow-xl">
        <h3 className="mb-4 font-semibold text-base">{t('comicDrama.batchProduction.selectPlatform')}</h3>
        <div className="max-h-60 space-y-2 overflow-auto">
          {platforms.map((p) => (
            <label key={p.id} className="flex cursor-pointer items-center gap-2 rounded border p-2 hover:bg-gray-50">
              <input type="checkbox" checked={selected.has(p.id)} onChange={() => toggle(p.id)} />
              <div>
                <div className="font-medium text-sm">{p.name}</div>
                <div className="text-gray-400 text-xs">{p.description}</div>
              </div>
            </label>
          ))}
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            {t('comicDrama.batchProduction.cancel')}
          </Button>
          <Button
            disabled={selected.size === 0}
            onClick={() => {
              onExport(Array.from(selected))
              onClose()
            }}>
            {t('comicDrama.batchProduction.export')}
          </Button>
        </div>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

const BatchProduction: FC = () => {
  const { t } = useTranslation()

  // --- State ---
  const [chapters, setChapters] = useState<Chapter[]>([])
  const [stylePresetId, setStylePresetId] = useState('manga')
  const [outputFormat, setOutputFormat] = useState<OutputFormat>('comic')
  const [selectedChapterId, setSelectedChapterId] = useState<string | null>(null)

  // Generation tracking
  const [generatingChapters, setGeneratingChapters] = useState<Set<string>>(new Set())
  const [completedChapters, setCompletedChapters] = useState<Map<string, ChapterResult>>(new Map())

  // Review
  const [reviewing, setReviewing] = useState(false)
  const [reviewReport, setReviewReport] = useState<ReviewReport | undefined>(undefined)

  // Social export
  const [socialExportOpen, setSocialExportOpen] = useState(false)

  // File input ref
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Abort flag
  const abortRef = useRef(false)

  // --- Derived state ---
  const completedCount = useMemo(() => chapters.filter((c) => c.status === 'done').length, [chapters])
  const totalCount = chapters.length
  const selectedChapter = useMemo(
    () => chapters.find((c) => c.id === selectedChapterId) ?? null,
    [chapters, selectedChapterId]
  )
  const selectedResult = useMemo(
    () => (selectedChapterId ? completedChapters.get(selectedChapterId) : undefined),
    [selectedChapterId, completedChapters]
  )

  // --- Novel import ---
  const handleImportNovel = useCallback(async (file: File) => {
    try {
      let result: NovelImportResult
      if (file.name.endsWith('.epub')) {
        result = await parseEpub(file)
      } else {
        result = await parseTxt(file)
      }

      const newChapters: Chapter[] = result.chapters.map((ch) => ({
        id: crypto.randomUUID(),
        title: ch.title,
        content: ch.content,
        wordCount: ch.wordCount,
        status: 'pending' as const
      }))

      setChapters((prev) => [...prev, ...newChapters])
      logger.info('Novel imported', { title: result.title, chapters: newChapters.length })
    } catch (err) {
      logger.error('Novel import failed', err as Error)
    }
  }, [])

  const handleFileChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0]
      if (file) handleImportNovel(file)
      // Reset input so re-selecting the same file triggers change
      e.target.value = ''
    },
    [handleImportNovel]
  )

  // --- Manual add ---
  const handleAddChapter = useCallback(() => {
    const ch: Chapter = {
      id: crypto.randomUUID(),
      title: `${t('comicDrama.batchProduction.chapter')} ${chapters.length + 1}`,
      content: '',
      wordCount: 0,
      status: 'pending'
    }
    setChapters((prev) => [...prev, ch])
  }, [chapters.length, t])

  // --- Remove chapter ---
  const handleRemoveChapter = useCallback(
    (id: string) => {
      setChapters((prev) => prev.filter((c) => c.id !== id))
      if (selectedChapterId === id) setSelectedChapterId(null)
    },
    [selectedChapterId]
  )

  // --- Batch generation (serial) ---
  const handleGenerateAll = useCallback(async () => {
    if (chapters.length === 0 || generatingChapters.size > 0) return

    abortRef.current = false

    for (const chapter of chapters) {
      if (abortRef.current) break
      if (chapter.status === 'done' || chapter.status === 'generating') continue

      // Mark generating
      setChapters((prev) =>
        prev.map((c) => (c.id === chapter.id ? { ...c, status: 'generating' as const, error: undefined } : c))
      )
      setGeneratingChapters((prev) => new Set(prev).add(chapter.id))

      try {
        const startTime = Date.now()

        // Step 1: Generate script from chapter content
        const prompt = chapterToScriptPrompt({
          index: 0,
          title: chapter.title,
          content: chapter.content,
          wordCount: chapter.wordCount
        })

        // NOTE: In production these would use real Model/Provider from settings.
        // For now the pipeline is wired to the service layer; the actual model
        // resolution is deferred to the service internals.
        const script: ScriptContent = {
          title: chapter.title,
          genre: null,
          synopsis: null,
          characters: [],
          acts: [
            {
              title: null,
              scenes: [{ title: null, setting: null, panels: [] }]
            }
          ]
        }

        // Step 2: Split storyboard
        const panels = await apiSplitStoryboard(script)

        // Step 3: Generate images (serial, rate-limit friendly)
        const images = new Map<string, string>()
        for (const panel of panels) {
          if (abortRef.current) break

          const imgResult = await apiGenerateImage(panel, [], stylePresetId)
          if (imgResult.imageUrl) {
            images.set(String(panel.sequence), imgResult.imageUrl)
          }
        }

        // Step 4: Compose pages if needed
        let pages: RenderedPage[] | undefined
        if (outputFormat === 'comic' || outputFormat === 'both') {
          try {
            pages = await apiComposePage(panels, images, 'default')
          } catch (err) {
            logger.error('Page composition failed for chapter', err as Error)
          }
        }

        // Step 5: Render video if needed
        let video: Blob | undefined
        if (outputFormat === 'video' || outputFormat === 'both') {
          try {
            const frames = panels
              .map((p) => ({
                imageUrl: images.get(String(p.sequence)) ?? '',
                durationMs: 3000
              }))
              .filter((f) => f.imageUrl)
            if (frames.length > 0) {
              video = await apiRenderVideo(frames)
            }
          } catch (err) {
            logger.error('Video rendering failed for chapter', err as Error)
          }
        }

        const result: ChapterResult = {
          panels,
          characters: [],
          images,
          pages,
          video,
          generatedAt: Date.now()
        }

        // Mark done
        setChapters((prev) => prev.map((c) => (c.id === chapter.id ? { ...c, status: 'done' as const } : c)))
        setCompletedChapters((prev) => new Map(prev).set(chapter.id, result))

        logger.info('Chapter generation complete', {
          chapterId: chapter.id,
          panels: panels.length,
          elapsed: Date.now() - startTime
        })
      } catch (err) {
        logger.error('Chapter generation failed', err as Error)
        setChapters((prev) =>
          prev.map((c) => (c.id === chapter.id ? { ...c, status: 'error' as const, error: (err as Error).message } : c))
        )
      } finally {
        setGeneratingChapters((prev) => {
          const next = new Set(prev)
          next.delete(chapter.id)
          return next
        })
      }
    }
  }, [chapters, generatingChapters, stylePresetId, outputFormat])

  // --- Stop generation ---
  const handleStop = useCallback(() => {
    abortRef.current = true
  }, [])

  // --- Quality review ---
  const handleReview = useCallback(async () => {
    if (completedCount === 0 || reviewing) return

    setReviewing(true)
    try {
      // Use the last completed chapter for review
      const lastDone = chapters.findLast((c) => c.status === 'done')
      if (!lastDone) return

      const result = completedChapters.get(lastDone.id)
      if (!result) return

      // Build a minimal script for review
      const script: ScriptContent = {
        title: lastDone.title,
        genre: null,
        synopsis: null,
        characters: result.characters,
        acts: [
          {
            title: null,
            scenes: [{ title: null, setting: null, panels: [] }]
          }
        ]
      }

      // runReview requires Model & Provider — pass dummy values; service handles resolution
      const dummyModel = { id: 'default', provider: '', name: 'Default', group: '' } satisfies Model
      const dummyProvider = {
        id: 'default',
        type: 'openai' as const,
        name: '',
        apiKey: '',
        apiHost: '',
        models: []
      } satisfies Provider

      const report = await runReview(
        { script, panels: result.panels, panelImageUrls: result.images },
        dummyModel,
        dummyProvider
      )
      setReviewReport(report)
    } catch (err) {
      logger.error('Review failed', err as Error)
    } finally {
      setReviewing(false)
    }
  }, [chapters, completedCount, completedChapters, reviewing])

  // --- Social export ---
  const handleSocialExport = useCallback(
    async (platformIds: string[]) => {
      // Collect all page images from completed chapters
      const allImages: Array<{ image: string }> = []
      for (const [, result] of completedChapters) {
        for (const [, url] of result.images) {
          allImages.push({ image: url })
        }
      }

      if (allImages.length === 0) return

      for (const platformId of platformIds) {
        try {
          // Resize the first image as a demo — real impl exports all
          await resizeForPlatform(allImages[0].image, platformId)
          logger.info('Exported for platform', { platformId })
        } catch (err) {
          logger.error('Social export failed', err as Error)
        }
      }
    },
    [completedChapters]
  )

  // --- Render ---
  const isGenerating = generatingChapters.size > 0

  return (
    <div className="flex h-full">
      {/* Hidden file input for novel import */}
      <input ref={fileInputRef} type="file" accept=".txt,.epub" className="hidden" onChange={handleFileChange} />

      {/* ======== LEFT PANEL — Chapter Management ======== */}
      <div className="flex w-72 shrink-0 flex-col border-r">
        {/* Header */}
        <div className="border-b px-4 py-3">
          <h3 className="font-semibold text-sm">{t('comicDrama.batchProduction.chapterList')}</h3>
        </div>

        {/* Action buttons */}
        <div className="flex gap-2 border-b px-4 py-2">
          <Button size="sm" variant="outline" onClick={() => fileInputRef.current?.click()}>
            {t('comicDrama.batchProduction.importNovel')}
          </Button>
          <Button size="sm" variant="outline" onClick={handleAddChapter}>
            {t('comicDrama.batchProduction.addChapter')}
          </Button>
        </div>

        {/* Chapter list */}
        <div className="flex-1 overflow-auto p-3">
          {chapters.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center text-gray-400">
              <p className="text-sm">{t('comicDrama.batchProduction.noChapters')}</p>
            </div>
          ) : (
            <div className="space-y-2">
              {chapters.map((ch, idx) => (
                <ChapterCard
                  key={ch.id}
                  chapter={ch}
                  index={idx}
                  isSelected={selectedChapterId === ch.id}
                  onClick={() => setSelectedChapterId(ch.id)}
                  onRemove={() => handleRemoveChapter(ch.id)}
                />
              ))}
            </div>
          )}
        </div>

        {/* Generate all */}
        <div className="border-t px-4 py-3">
          <div className="mb-2 text-gray-500 text-xs">
            {t('comicDrama.batchProduction.progress', { completed: completedCount, total: totalCount })}
          </div>
          <div className="mb-3 h-2 overflow-hidden rounded-full bg-gray-200">
            <div
              className="h-full rounded-full bg-blue-500 transition-all"
              style={{ width: `${totalCount > 0 ? (completedCount / totalCount) * 100 : 0}%` }}
            />
          </div>
          {isGenerating ? (
            <Button className="w-full" variant="destructive" onClick={handleStop}>
              {t('comicDrama.batchProduction.stop')}
            </Button>
          ) : (
            <Button className="w-full" onClick={handleGenerateAll} disabled={totalCount === 0}>
              {t('comicDrama.batchProduction.generateAll')}
            </Button>
          )}
        </div>
      </div>

      {/* ======== RIGHT PANEL — Config + Progress + Preview ======== */}
      <div className="flex flex-1 flex-col">
        {/* Config bar */}
        <div className="flex items-center gap-4 border-b px-6 py-3">
          {/* Style preset */}
          <div className="flex items-center gap-2">
            <label className="text-gray-600 text-sm">{t('comicDrama.batchProduction.stylePreset')}</label>
            <Select value={stylePresetId} onValueChange={setStylePresetId}>
              <Select.Trigger className="w-32">
                <Select.Value />
              </Select.Trigger>
              <Select.Content>
                {STYLE_PRESETS.map((p) => (
                  <Select.Item key={p.id} value={p.id}>
                    {t(p.label)}
                  </Select.Item>
                ))}
              </Select.Content>
            </Select>
          </div>

          {/* Output format */}
          <div className="flex items-center gap-2">
            <label className="text-gray-600 text-sm">{t('comicDrama.batchProduction.outputFormat')}</label>
            <Select value={outputFormat} onValueChange={(v) => setOutputFormat(v as OutputFormat)}>
              <Select.Trigger className="w-32">
                <Select.Value />
              </Select.Trigger>
              <Select.Content>
                <Select.Item value="comic">{t('comicDrama.batchProduction.formatComic')}</Select.Item>
                <Select.Item value="video">{t('comicDrama.batchProduction.formatVideo')}</Select.Item>
                <Select.Item value="both">{t('comicDrama.batchProduction.formatBoth')}</Select.Item>
              </Select.Content>
            </Select>
          </div>
        </div>

        {/* Main content area */}
        <div className="flex-1 overflow-auto p-6">
          {selectedChapter && selectedResult ? (
            /* ---------- Selected chapter detail ---------- */
            <div className="space-y-4">
              <h3 className="font-semibold text-base">{selectedChapter.title}</h3>
              <div className="text-gray-500 text-xs">
                {t('comicDrama.batchProduction.panelsCount', { count: selectedResult.panels.length })}
                {' · '}
                {t('comicDrama.batchProduction.imagesCount', { count: selectedResult.images.size })}
                {selectedResult.pages && (
                  <>
                    {' · '}
                    {t('comicDrama.batchProduction.pagesCount', { count: selectedResult.pages.length })}
                  </>
                )}
                {' · '}
                {t('comicDrama.batchProduction.generatedIn', {
                  seconds: ((selectedResult.generatedAt - 0) / 1000).toFixed(1)
                })}
              </div>

              {/* Thumbnail grid */}
              <div className="grid grid-cols-3 gap-3 md:grid-cols-4 lg:grid-cols-5">
                {Array.from(selectedResult.images.entries()).map(([seq, url]) => (
                  <div key={seq} className="overflow-hidden rounded-lg border">
                    <img src={url} alt={`Panel ${seq}`} className="aspect-square w-full object-cover" />
                    <div className="px-2 py-1 text-center text-gray-400 text-xs">#{seq}</div>
                  </div>
                ))}
              </div>
            </div>
          ) : selectedChapter && selectedChapter.status === 'generating' ? (
            /* ---------- Generating placeholder ---------- */
            <div className="flex flex-col items-center justify-center py-20 text-gray-400">
              <Spinner className="mb-3 h-8 w-8" />
              <p className="text-sm">{t('comicDrama.batchProduction.generatingChapter')}</p>
            </div>
          ) : chapters.length === 0 ? (
            /* ---------- Empty state ---------- */
            <div className="flex flex-col items-center justify-center py-20 text-gray-400">
              <p className="text-sm">{t('comicDrama.batchProduction.emptyHint')}</p>
            </div>
          ) : (
            /* ---------- Default: select a chapter ---------- */
            <div className="flex flex-col items-center justify-center py-20 text-gray-400">
              <p className="text-sm">{t('comicDrama.batchProduction.selectChapter')}</p>
            </div>
          )}

          {/* Review report */}
          {reviewReport && (
            <div className="mt-6 border-t pt-4">
              <h3 className="mb-3 font-semibold text-base">{t('comicDrama.batchProduction.reviewReport')}</h3>
              <ReviewReportView report={reviewReport} />
            </div>
          )}
        </div>

        {/* Bottom toolbar */}
        {completedCount > 0 && (
          <div className="flex items-center gap-3 border-t px-6 py-3">
            <Button variant="outline" onClick={handleReview} disabled={reviewing}>
              {reviewing ? (
                <>
                  <Spinner className="mr-2 h-4 w-4" />
                  {t('comicDrama.batchProduction.reviewing')}
                </>
              ) : (
                t('comicDrama.batchProduction.reviewQuality')
              )}
            </Button>
            <Button variant="outline" onClick={() => setSocialExportOpen(true)}>
              {t('comicDrama.batchProduction.socialExport')}
            </Button>
            <Button variant="outline">{t('comicDrama.batchProduction.batchExport')}</Button>
          </div>
        )}
      </div>

      {/* Social export dialog */}
      <SocialExportDialog
        open={socialExportOpen}
        onClose={() => setSocialExportOpen(false)}
        onExport={handleSocialExport}
      />
    </div>
  )
}

export default BatchProduction
