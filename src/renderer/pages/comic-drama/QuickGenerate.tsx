/**
 * @file QuickGenerate — one-click pipeline: idea → script → storyboard → characters → images → layout.
 *
 * The core UX of the comic-drama system. Accepts a one-line idea and
 * style preset, then runs the full 6-step pipeline automatically.
 */

import type { FC } from 'react'
import { useCallback, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '@cherrystudio/ui'
import { Spinner } from '@cherrystudio/ui'
import { loggerService } from '@logger'
import { getProviderById } from '@renderer/services/ProviderService'
import { executeBatchJob, type BatchPanel } from '@renderer/services/comicDrama/batchImageGenerator'
import { extractCharacters } from '@renderer/services/comicDrama/characterExtractor'
import { compilePrompt } from '@renderer/services/comicDrama/promptCompiler'
import { renderPage, suggestLayout, type RenderedPage } from '@renderer/services/comicDrama/layoutEngine'
import { generateScript } from '@renderer/services/comicDrama/scriptGenerator'
import { splitStoryboard } from '@renderer/services/comicDrama/storyboardSplitter'
import { STYLE_PRESETS, getStylePresetById } from '@shared/data/comicDrama/stylePresets'
import type { ScriptContent, StoryboardPanel, CharacterProfile } from '@shared/data/types/comicDrama'
import ExportConfigPanel from './components/ExportConfigPanel'
import TranslationWorkbench from './components/TranslationWorkbench'

const logger = loggerService.withContext('QuickGenerate')

// ---------------------------------------------------------------------------
// Pipeline state
// ---------------------------------------------------------------------------

type PipelineStep = 'input' | 'script' | 'storyboard' | 'characters' | 'images' | 'layout' | 'done' | 'error'

interface PipelineState {
  step: PipelineStep
  input: string
  stylePresetId: string
  script?: ScriptContent
  panels?: StoryboardPanel[]
  characters?: CharacterProfile[]
  panelImages?: Map<string, string>
  renderedPages?: RenderedPage[]
  error?: string
  progress: number
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

interface QuickGenerateProps {
  /** Pre-fill input from a template */
  initialInput?: string
  /** Switch to another tab after generation completes */
  onNavigate?: (tab: string) => void
}

const QuickGenerate: FC<QuickGenerateProps> = ({ initialInput, onNavigate }) => {
  const { t } = useTranslation()

  const [state, setState] = useState<PipelineState>({
    step: 'input',
    input: initialInput ?? '',
    stylePresetId: 'japanese-manga',
    progress: 0
  })

  const [showExportConfig, setShowExportConfig] = useState(false)
  const [showTranslation, setShowTranslation] = useState(false)

  const setStep = useCallback((step: PipelineStep, extra?: Partial<PipelineState>) => {
    setState((prev) => ({ ...prev, step, ...extra }))
  }, [])

  // ---------------------------------------------------------------------------
  // Pipeline execution
  // ---------------------------------------------------------------------------

  const runPipeline = useCallback(async () => {
    const { input, stylePresetId } = state
    if (!input.trim()) return

    // Resolve a text model for LLM calls (script, characters)
    const textProvider = resolveTextProvider()
    if (!textProvider) {
      setStep('error', { error: t('comicDrama.quickGenerate.noTextModel') })
      return
    }
    const { model, provider } = textProvider

    try {
      // Step 2: generate script
      setStep('script', { progress: 10 })
      const script = await generateScript(input, model, provider)
      setStep('script', { script, progress: 20 })

      // Step 3: split storyboard
      setStep('storyboard', { progress: 30 })
      const panels = splitStoryboard(script)
      setStep('storyboard', { panels, progress: 40 })

      // Step 4: extract characters
      setStep('characters', { progress: 50 })
      const characters = await extractCharacters(script, model, provider)
      setStep('characters', { characters, progress: 60 })

      // Step 5: generate images via batch job
      setStep('images', { progress: 65 })
      const preset = getStylePresetById(stylePresetId)
      const styleArg = preset
        ? {
            stylePrompt: preset.stylePrompt,
            negativePrompt: preset.negativePrompt,
            forbiddenJson: [],
            colorPaletteJson: []
          }
        : undefined

      const jobs: BatchPanel[] = panels.map((p) => {
        const compiled = compilePrompt(p, characters, styleArg)
        return {
          panelId: p.sequence.toString(),
          request: { prompt: compiled.prompt, negativePrompt: compiled.negativePrompt }
        }
      })

      const results = await executeBatchJob({
        id: crypto.randomUUID(),
        panels: jobs,
        concurrency: 2,
        onProgress: (p) => {
          const pct = 65 + Math.round((p.completed / p.total) * 25)
          setState((prev) => ({ ...prev, progress: pct }))
        }
      })

      // Build panel image URL map
      const panelImages = new Map<string, string>()
      for (const [id, result] of results) {
        panelImages.set(id, result.imageUrl ?? '')
      }
      setStep('images', { panelImages, progress: 90 })

      // Step 6: layout
      setStep('layout', { progress: 92 })
      const template = suggestLayout(panels.length)

      // Convert panel images to data-url array for the layout engine
      const imageArray: Array<{ dataUrl: string; width: number; height: number } | null> = []
      for (let i = 0; i < template.panelCount; i++) {
        const url = panelImages.get(i.toString())
        if (url) {
          imageArray.push({ dataUrl: url, width: 1024, height: 1024 })
        } else {
          imageArray.push(null)
        }
      }

      const renderedPages = [await renderPage({ template, panelImages: imageArray })]
      setStep('done', { renderedPages, progress: 100 })

      logger.info('Pipeline completed', { panelCount: panels.length })
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      logger.error('Pipeline failed', err instanceof Error ? err : new Error(message))
      setStep('error', { error: message })
    }
  }, [state, setStep, t])

  // ---------------------------------------------------------------------------
  // Step indicators
  // ---------------------------------------------------------------------------

  const STEPS: { key: PipelineStep; label: string }[] = [
    { key: 'input', label: t('comicDrama.quickGenerate.steps.input') },
    { key: 'script', label: t('comicDrama.quickGenerate.steps.script') },
    { key: 'storyboard', label: t('comicDrama.quickGenerate.steps.storyboard') },
    { key: 'characters', label: t('comicDrama.quickGenerate.steps.characters') },
    { key: 'images', label: t('comicDrama.quickGenerate.steps.images') },
    { key: 'layout', label: t('comicDrama.quickGenerate.steps.layout') }
  ]

  const stepOrder: PipelineStep[] = ['input', 'script', 'storyboard', 'characters', 'images', 'layout', 'done']
  const currentIdx = stepOrder.indexOf(state.step)

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  return (
    <div className="flex h-full flex-col">
      {/* Step indicator bar */}
      <div className="flex items-center justify-center gap-2 border-b px-6 py-4">
        {STEPS.map((s, idx) => {
          const isCompleted = idx < currentIdx
          const isCurrent = s.key === state.step || (s.key === 'layout' && state.step === 'done')
          return (
            <div key={s.key} className="flex items-center gap-2">
              {idx > 0 && <div className={`h-0.5 w-8 ${isCompleted ? 'bg-blue-500' : 'bg-gray-200'}`} />}
              <div
                className={`flex items-center gap-1.5 rounded-full px-3 py-1 font-medium text-xs ${
                  isCompleted
                    ? 'bg-blue-100 text-blue-700'
                    : isCurrent
                      ? 'bg-blue-500 text-white'
                      : 'bg-gray-100 text-gray-400'
                }`}>
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white/20 text-[10px]">
                  {isCompleted ? '✓' : idx + 1}
                </span>
                {s.label}
              </div>
            </div>
          )
        })}
      </div>

      {/* Content area */}
      <div className="flex-1 overflow-auto p-6">
        {/* Step 1: Input */}
        {(state.step === 'input' || state.step === 'error') && (
          <div className="mx-auto max-w-2xl space-y-6">
            <textarea
              className="w-full resize-none rounded-lg border bg-white p-4 text-sm focus:border-blue-400 focus:outline-none focus:ring-1 focus:ring-blue-400 dark:bg-gray-900 dark:text-white"
              rows={4}
              placeholder={t('comicDrama.quickGenerate.inputPlaceholder')}
              value={state.input}
              onChange={(e) => setState((prev) => ({ ...prev, input: e.target.value }))}
            />

            {/* Style presets */}
            <div>
              <p className="mb-2 font-medium text-gray-700 text-sm dark:text-gray-300">
                {t('comicDrama.quickGenerate.stylePreset')}
              </p>
              <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-7">
                {STYLE_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    className={`flex flex-col items-center gap-1 rounded-lg border p-3 text-xs transition-all hover:shadow-sm ${
                      state.stylePresetId === preset.id
                        ? 'border-blue-500 bg-blue-50 ring-1 ring-blue-500 dark:bg-blue-900/20'
                        : 'border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-800'
                    }`}
                    onClick={() => setState((prev) => ({ ...prev, stylePresetId: preset.id }))}>
                    {/* Color swatch as thumbnail placeholder */}
                    <div
                      className="h-10 w-10 rounded"
                      style={{ background: preset.colorPalette.slice(0, 3).join(', ') }}
                    />
                    <span className="mt-1 truncate">{preset.name}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Error message */}
            {state.step === 'error' && state.error && (
              <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-red-700 text-sm dark:border-red-800 dark:bg-red-900/20 dark:text-red-300">
                {state.error}
              </div>
            )}

            {/* Generate button */}
            <Button
              variant="default"
              size="lg"
              className="w-full font-semibold text-base"
              disabled={!state.input.trim()}
              onClick={runPipeline}>
              {t('comicDrama.quickGenerate.start')}
            </Button>
          </div>
        )}

        {/* Steps 2-5: processing */}
        {['script', 'storyboard', 'characters', 'images', 'layout'].includes(state.step) && (
          <div className="mx-auto max-w-2xl space-y-6">
            {/* Progress bar */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="font-medium">{STEPS.find((s) => s.key === state.step)?.label}</span>
                <span className="text-gray-500">{state.progress}%</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700">
                <div
                  className="h-full rounded-full bg-blue-500 transition-all duration-500"
                  style={{ width: `${state.progress}%` }}
                />
              </div>
            </div>

            {/* Status animation */}
            <div className="flex flex-col items-center py-12 text-gray-500">
              <Spinner className="mb-4 h-10 w-10" />
              <p className="text-sm">
                {t('comicDrama.quickGenerate.processing', { step: STEPS.find((s) => s.key === state.step)?.label })}
              </p>
            </div>

            {/* Intermediate previews */}
            {state.step === 'script' && state.script && <ScriptPreview script={state.script} />}
            {state.step === 'storyboard' && state.panels && <StoryboardPreview count={state.panels.length} />}
            {state.step === 'characters' && state.characters && <CharacterPreview characters={state.characters} />}
            {state.step === 'images' && state.panelImages && state.panelImages.size > 0 && (
              <ImagePreview images={state.panelImages} />
            )}
          </div>
        )}

        {/* Step 6: Done */}
        {state.step === 'done' && (
          <div className="mx-auto max-w-3xl space-y-6">
            {/* Success banner */}
            <div className="flex items-center gap-3 rounded-lg border border-green-200 bg-green-50 p-4 dark:border-green-800 dark:bg-green-900/20">
              <span className="text-2xl">🎉</span>
              <div>
                <p className="font-medium text-green-800 dark:text-green-200">
                  {t('comicDrama.quickGenerate.complete')}
                </p>
                {state.script && (
                  <p className="text-green-600 text-sm dark:text-green-400">
                    {state.script.title} · {state.panels?.length ?? 0} {t('comicDrama.quickGenerate.panels')}
                  </p>
                )}
              </div>
            </div>

            {/* Layout preview */}
            {state.renderedPages && state.renderedPages.length > 0 && (
              <div className="overflow-hidden rounded-lg border">
                <img src={state.renderedPages[0].dataUrl} alt="Layout preview" className="w-full" />
              </div>
            )}

            {/* Action buttons */}
            <div className="flex gap-3">
              <Button
                variant="default"
                onClick={() => {
                  // Export is handled by PanelEditor; navigate there
                  onNavigate?.('panel')
                }}>
                {t('comicDrama.quickGenerate.exportPng')}
              </Button>
              <Button variant="outline" onClick={() => setShowExportConfig((v) => !v)}>
                {t('comicDrama.quickGenerate.exportConfig', '导出配置')}
              </Button>
              <Button variant="outline" onClick={() => setShowTranslation((v) => !v)}>
                {t('comicDrama.quickGenerate.translation', '多语言翻译')}
              </Button>
              <Button variant="outline" onClick={() => onNavigate?.('editor')}>
                {t('comicDrama.quickGenerate.continueEditor')}
              </Button>
              <Button variant="outline" onClick={() => onNavigate?.('panel')}>
                {t('comicDrama.quickGenerate.continueLayout')}
              </Button>
              <Button
                variant="ghost"
                onClick={() => {
                  setState({
                    step: 'input',
                    input: '',
                    stylePresetId: 'japanese-manga',
                    progress: 0
                  })
                }}>
                {t('comicDrama.quickGenerate.restart')}
              </Button>
            </div>

            {/* Export Config Panel (expandable) */}
            {showExportConfig && (
              <div className="rounded-lg border">
                <ExportConfigPanel />
              </div>
            )}

            {/* Translation Workbench (expandable) */}
            {showTranslation && (
              <div className="rounded-lg border">
                <TranslationWorkbench />
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Preview sub-components
// ---------------------------------------------------------------------------

const ScriptPreview: FC<{ script: ScriptContent }> = ({ script }) => (
  <div className="rounded-lg border bg-white p-4 dark:bg-gray-800">
    <h3 className="font-semibold text-base">{script.title}</h3>
    {script.synopsis && <p className="mt-1 text-gray-600 text-sm dark:text-gray-400">{script.synopsis}</p>}
    {script.genre && (
      <span className="mt-2 inline-block rounded-full bg-blue-100 px-2 py-0.5 text-blue-700 text-xs">
        {script.genre}
      </span>
    )}
  </div>
)

const StoryboardPreview: FC<{ count: number }> = ({ count }) => (
  <div className="rounded-lg border bg-white p-4 dark:bg-gray-800">
    <p className="text-gray-600 text-sm dark:text-gray-400">{count} panels generated</p>
  </div>
)

const CharacterPreview: FC<{ characters: CharacterProfile[] }> = ({ characters }) => (
  <div className="flex flex-wrap gap-3">
    {characters.map((c) => (
      <div key={c.name} className="flex items-center gap-2 rounded-lg border bg-white px-3 py-2 dark:bg-gray-800">
        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-100 font-bold text-blue-700 text-sm">
          {c.name[0]}
        </div>
        <div>
          <p className="font-medium text-sm">{c.name}</p>
          <p className="text-gray-500 text-xs">{c.features.slice(0, 3).join(', ')}</p>
        </div>
      </div>
    ))}
  </div>
)

const ImagePreview: FC<{ images: Map<string, string> }> = ({ images }) => (
  <div className="grid grid-cols-4 gap-2">
    {Array.from(images.entries()).map(([id, url]) => (
      <div key={id} className="overflow-hidden rounded-lg border">
        {url ? (
          <img src={url} alt={`Panel ${id}`} className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-24 items-center justify-center bg-gray-100 text-gray-400 text-xs">#{id}</div>
        )}
      </div>
    ))}
  </div>
)

// ---------------------------------------------------------------------------
// Provider resolution helper
// ---------------------------------------------------------------------------

function resolveTextProvider():
  | { model: import('@renderer/types').Model; provider: import('@renderer/types').Provider }
  | undefined {
  // Walk all providers, pick the first one with text models
  try {
    // Try the default painting provider path (same as imageGenerator)
    // For text generation we just need any provider with an LLM model
    const providers = [
      getProviderById('openai'),
      getProviderById('openrouter'),
      getProviderById('deepseek'),
      getProviderById('siliconflow')
    ].filter(Boolean)

    if (providers.length === 0) return undefined

    const provider = providers[0]!
    const mid = provider.models?.[0]?.id ?? 'gpt-4o'
    const model = { id: mid, provider: provider.id, name: mid, group: '' }
    return { model, provider }
  } catch {
    return undefined
  }
}

export default QuickGenerate
