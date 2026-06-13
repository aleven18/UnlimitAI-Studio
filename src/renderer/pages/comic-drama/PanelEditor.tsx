/**
 * @file PanelEditor — Phase 2 core panel layout编排 UI.
 *
 * Provides layout template selection, drag-to-reorder panel list, real-time
 * Canvas preview with speech-bubble overlay, and multi-format export (PNG /
 * PDF / WEBP). Uses @dnd-kit via the Sortable composite from @cherrystudio/ui.
 */
import {
  Badge,
  Button,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Slider,
  Spinner,
  Switch,
  Tooltip
} from '@cherrystudio/ui'
import type { FC } from 'react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { loggerService } from '@logger'
import type { StoryboardPanel } from '@shared/data/types/comicDrama'
import {
  getLayoutTemplates,
  renderPage,
  suggestLayout,
  type LayoutTemplate
} from '@renderer/services/comicDrama/layoutEngine'
import type { SpeechBubble } from '@renderer/services/comicDrama/speechBubbleRenderer'
import { exportAsPdf, exportAsPng, exportAsWebp } from '@renderer/services/comicDrama/pageExporter'
import { Sortable } from '@cherrystudio/ui'
import PanelPrecisionEditor from './components/PanelPrecisionEditor'
import LayoutPrecisionPanel from './components/LayoutPrecisionPanel'
import EffectsLibrary from './components/EffectsLibrary'
import AnnotationLayer from './components/AnnotationLayer'

const logger = loggerService.withContext('PanelEditor')

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface PanelEditorProps {
  panels: StoryboardPanel[]
  /** Map from panel index → image data URL */
  panelImages: Map<number, string>
}

type ZoomMode = 'fit-width' | 'fit-page' | number

interface ExportFormat {
  id: 'png' | 'pdf' | 'webp'
  labelKey: string
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Convert StoryboardPanel dialogue into SpeechBubble[] for a given slot. */
function extractBubbles(panel: StoryboardPanel): SpeechBubble[] {
  return panel.dialogue.map((d) => ({
    text: d.text,
    type:
      d.bubbleType === 'speech' ||
      d.bubbleType === 'thought' ||
      d.bubbleType === 'narration' ||
      d.bubbleType === 'shout'
        ? d.bubbleType
        : 'speech',
    tailDirection: 'bottom' as const
  }))
}

/** Page size presets (width × height in px). */
const PAGE_SIZES: Array<{ id: string; width: number; height: number; labelKey: string }> = [
  { id: 'a4', width: 2048, height: 2896, labelKey: 'comicDrama.panelEditor.pageSizeA4' },
  { id: 'square', width: 2048, height: 2048, labelKey: 'comicDrama.panelEditor.pageSizeSquare' },
  { id: 'wide', width: 2896, height: 2048, labelKey: 'comicDrama.panelEditor.pageSizeWide' }
]

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

/** Small SVG thumbnail preview of a layout template. */
const LayoutThumbnail: FC<{ template: LayoutTemplate; selected: boolean; onClick: () => void }> = ({
  template,
  selected,
  onClick
}) => {
  const W = 64
  const H = 90
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex flex-col items-center rounded-md border p-1.5 transition-colors ${
        selected ? 'border-blue-500 bg-blue-50' : 'border-gray-200 hover:border-gray-400'
      }`}>
      <svg width={W} height={H} viewBox={`0 0 ${template.pageWidth} ${template.pageHeight}`} className="mb-1">
        <rect x={0} y={0} width={template.pageWidth} height={template.pageHeight} fill="#f9f9f9" stroke="#ddd" />
        {template.slots.map((slot) => (
          <rect
            key={slot.index}
            x={slot.x * template.pageWidth}
            y={slot.y * template.pageHeight}
            width={slot.width * template.pageWidth}
            height={slot.height * template.pageHeight}
            fill={selected ? '#dbeafe' : '#e5e7eb'}
            stroke="#999"
            strokeWidth={8}
          />
        ))}
      </svg>
      <span className="text-[10px] text-gray-600">{template.name}</span>
    </button>
  )
}

/** Single draggable panel list item. */
const PanelListItem: FC<{
  panel: StoryboardPanel
  index: number
  dragState?: { isDragging: boolean; isDragOverlay: boolean }
}> = ({ panel, index, dragState }) => {
  const { t } = useTranslation()
  const opacity = dragState?.isDragging ? 0.4 : 1

  return (
    <div
      className="flex items-center gap-2 rounded-md border bg-white px-3 py-2 shadow-sm"
      style={{ opacity, cursor: 'grab' }}>
      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-gray-100 font-bold text-gray-600 text-xs">
        {index + 1}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-gray-700 text-xs">
          {panel.sceneDescription || t('comicDrama.panelEditor.emptyPanel')}
        </p>
        {panel.dialogue.length > 0 && (
          <p className="truncate text-[10px] text-gray-400">{panel.dialogue.map((d) => d.text).join(' / ')}</p>
        )}
      </div>
      <span className="text-[10px] text-gray-400">☰</span>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

const PanelEditor: FC<PanelEditorProps> = ({ panels, panelImages }) => {
  const { t } = useTranslation()

  // ---- Layout state ----
  const templates = useMemo(() => getLayoutTemplates(), [])
  const [selectedTemplateId, setSelectedTemplateId] = useState<string | null>(null)
  const selectedTemplate = useMemo(() => {
    if (selectedTemplateId) return templates.find((t) => t.id === selectedTemplateId) ?? null
    return null
  }, [selectedTemplateId, templates])

  // Auto-suggest layout when panels change
  useEffect(() => {
    if (panels.length > 0 && !selectedTemplateId) {
      const suggested = suggestLayout(panels.length)
      setSelectedTemplateId(suggested.id)
    }
  }, [panels.length, selectedTemplateId])

  // ---- Panel order (drag-to-reorder) ----
  const [orderedPanels, setOrderedPanels] = useState<StoryboardPanel[]>(panels)

  useEffect(() => {
    setOrderedPanels(panels)
  }, [panels])

  const handleReorder = useCallback(({ oldIndex, newIndex }: { oldIndex: number; newIndex: number }) => {
    setOrderedPanels((prev) => {
      const next = [...prev]
      const [moved] = next.splice(oldIndex, 1)
      next.splice(newIndex, 0, moved)
      return next
    })
  }, [])

  // ---- Preview state ----
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [zoom, setZoom] = useState<ZoomMode>('fit-page')
  const [showBubbles, setShowBubbles] = useState(true)
  const [isRendering, setIsRendering] = useState(false)

  // ---- Page settings ----
  const [pageSizeId, setPageSizeId] = useState('a4')
  const [gutter, setGutter] = useState(8)

  // ---- Side panel toggles ----
  const [showEffects, setShowEffects] = useState(false)
  const [showAnnotations, setShowAnnotations] = useState(false)

  const currentPageSize = useMemo(() => PAGE_SIZES.find((s) => s.id === pageSizeId) ?? PAGE_SIZES[0], [pageSizeId])

  // ---- Canvas rendering ----
  useEffect(() => {
    if (!selectedTemplate || !canvasRef.current) return

    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let cancelled = false
    setIsRendering(true)

    // Build panel image array for renderPage
    const panelImageData = selectedTemplate.slots.map((slot) => {
      const dataUrl = panelImages.get(slot.index)
      if (dataUrl) {
        return { dataUrl, width: currentPageSize.width, height: currentPageSize.height }
      }
      return null
    })

    // Build speech bubbles per slot
    const speechBubbles = selectedTemplate.slots.map((slot) => {
      const panel = orderedPanels[slot.index]
      return {
        slotIndex: slot.index,
        bubbles: panel && showBubbles ? extractBubbles(panel) : []
      }
    })

    // Adjust template to current page size
    const adjustedTemplate: LayoutTemplate = {
      ...selectedTemplate,
      pageWidth: currentPageSize.width,
      pageHeight: currentPageSize.height,
      gutterWidth: gutter
    }

    renderPage({ template: adjustedTemplate, panelImages: panelImageData, speechBubbles })
      .then((rendered) => {
        if (cancelled) return

        // Determine display dimensions
        const container = canvas.parentElement
        if (!container) return

        const containerW = container.clientWidth - 32 // padding
        const containerH = container.clientHeight - 32

        let displayW: number, displayH: number

        if (zoom === 'fit-width') {
          displayW = containerW
          displayH = (containerW / rendered.width) * rendered.height
        } else if (zoom === 'fit-page') {
          const scaleW = containerW / rendered.width
          const scaleH = containerH / rendered.height
          const scale = Math.min(scaleW, scaleH)
          displayW = rendered.width * scale
          displayH = rendered.height * scale
        } else {
          displayW = rendered.width * zoom
          displayH = rendered.height * zoom
        }

        canvas.width = rendered.width
        canvas.height = rendered.height
        canvas.style.width = `${displayW}px`
        canvas.style.height = `${displayH}px`

        // Draw rendered page onto canvas
        const img = new Image()
        img.onload = () => {
          if (cancelled) return
          ctx.clearRect(0, 0, rendered.width, rendered.height)
          ctx.drawImage(img, 0, 0)
          setIsRendering(false)
        }
        img.onerror = () => {
          logger.error('Failed to load rendered page image')
          setIsRendering(false)
        }
        img.src = rendered.dataUrl
      })
      .catch((err) => {
        logger.error('renderPage failed', err as Error)
        setIsRendering(false)
      })

    return () => {
      cancelled = true
    }
  }, [selectedTemplate, orderedPanels, panelImages, showBubbles, zoom, currentPageSize, gutter])

  // ---- Zoom controls ----
  const zoomIn = useCallback(() => {
    setZoom((prev) => {
      const current = prev === 'fit-width' || prev === 'fit-page' ? 0.5 : prev
      return Math.min(current + 0.25, 3)
    })
  }, [])

  const zoomOut = useCallback(() => {
    setZoom((prev) => {
      const current = prev === 'fit-width' || prev === 'fit-page' ? 0.5 : prev
      return Math.max(current - 0.25, 0.25)
    })
  }, [])

  // ---- Export ----
  const [isExporting, setIsExporting] = useState(false)

  const EXPORT_FORMATS: ExportFormat[] = [
    { id: 'png', labelKey: 'comicDrama.panelEditor.exportPng' },
    { id: 'pdf', labelKey: 'comicDrama.panelEditor.exportPdf' },
    { id: 'webp', labelKey: 'comicDrama.panelEditor.exportWebp' }
  ]

  const handleExport = useCallback(
    async (format: ExportFormat['id']) => {
      if (!selectedTemplate) return
      setIsExporting(true)

      try {
        const panelImageData = selectedTemplate.slots.map((slot) => {
          const dataUrl = panelImages.get(slot.index)
          if (dataUrl) return { dataUrl, width: currentPageSize.width, height: currentPageSize.height }
          return null
        })

        const speechBubbles = selectedTemplate.slots.map((slot) => {
          const panel = orderedPanels[slot.index]
          return {
            slotIndex: slot.index,
            bubbles: panel && showBubbles ? extractBubbles(panel) : []
          }
        })

        const adjustedTemplate: LayoutTemplate = {
          ...selectedTemplate,
          pageWidth: currentPageSize.width,
          pageHeight: currentPageSize.height,
          gutterWidth: gutter
        }

        const rendered = await renderPage({ template: adjustedTemplate, panelImages: panelImageData, speechBubbles })

        const baseName = 'comic-page'

        switch (format) {
          case 'png':
            await exportAsPng(rendered, `${baseName}.png`)
            break
          case 'webp':
            await exportAsWebp(rendered, `${baseName}.webp`)
            break
          case 'pdf':
            await exportAsPdf([rendered], `${baseName}.pdf`)
            break
        }
      } catch (err) {
        logger.error('Export failed', err as Error)
      } finally {
        setIsExporting(false)
      }
    },
    [selectedTemplate, orderedPanels, panelImages, showBubbles, currentPageSize, gutter]
  )

  // ---- Render ----
  return (
    <div className="flex h-full flex-col">
      <div className="flex flex-1 overflow-hidden">
        {/* ===== Left sidebar: layout + panel list ===== */}
        <div className="flex w-72 flex-col border-r bg-gray-50">
          {/* Layout template grid */}
          <div className="border-b p-3">
            <h3 className="mb-2 font-semibold text-gray-500 text-xs uppercase tracking-wide">
              {t('comicDrama.panelEditor.layoutTemplates')}
            </h3>
            <div className="grid grid-cols-3 gap-2">
              {templates.map((tmpl) => (
                <LayoutThumbnail
                  key={tmpl.id}
                  template={tmpl}
                  selected={selectedTemplateId === tmpl.id}
                  onClick={() => setSelectedTemplateId(tmpl.id)}
                />
              ))}
            </div>

            {/* Auto-suggest */}
            {panels.length > 0 && (
              <Button
                variant="outline"
                size="sm"
                className="mt-2 w-full"
                onClick={() => {
                  const suggested = suggestLayout(orderedPanels.length)
                  setSelectedTemplateId(suggested.id)
                }}>
                {t('comicDrama.panelEditor.autoSuggest')}
              </Button>
            )}
          </div>

          {/* Panel drag list */}
          <div className="flex-1 overflow-auto p-3">
            <h3 className="mb-2 font-semibold text-gray-500 text-xs uppercase tracking-wide">
              {t('comicDrama.panelEditor.panelOrder')}
            </h3>
            {orderedPanels.length === 0 ? (
              <p className="text-gray-400 text-xs">{t('comicDrama.panelEditor.noPanels')}</p>
            ) : (
              <Sortable
                items={orderedPanels}
                itemKey={(_, index) => String(index)}
                onSortEnd={handleReorder}
                layout="list"
                useDragOverlay
                renderItem={(item, index, dragState) => (
                  <PanelListItem panel={item} index={index} dragState={dragState} />
                )}
                gap={6}
              />
            )}
          </div>
        </div>

        {/* ===== Right: Preview area ===== */}
        <div className="flex flex-1 flex-col">
          {/* Preview toolbar */}
          <div className="flex items-center gap-2 border-b px-4 py-2">
            <Tooltip content={t('comicDrama.panelEditor.fitWidth')}>
              <Button
                variant={zoom === 'fit-width' ? 'default' : 'ghost'}
                size="sm"
                onClick={() => setZoom('fit-width')}>
                ↔
              </Button>
            </Tooltip>
            <Tooltip content={t('comicDrama.panelEditor.fitPage')}>
              <Button variant={zoom === 'fit-page' ? 'default' : 'ghost'} size="sm" onClick={() => setZoom('fit-page')}>
                ⤡
              </Button>
            </Tooltip>
            <Tooltip content={t('comicDrama.panelEditor.zoomOut')}>
              <Button variant="ghost" size="sm" onClick={zoomOut}>
                −
              </Button>
            </Tooltip>
            <Tooltip content={t('comicDrama.panelEditor.zoomIn')}>
              <Button variant="ghost" size="sm" onClick={zoomIn}>
                +
              </Button>
            </Tooltip>
            <span className="text-gray-400 text-xs">
              {typeof zoom === 'number' ? `${Math.round(zoom * 100)}%` : t(`comicDrama.panelEditor.${zoom}`)}
            </span>

            <div className="flex-1" />

            {/* Annotation & Effects toggles */}
            <Button
              variant={showAnnotations ? 'default' : 'ghost'}
              size="sm"
              onClick={() => setShowAnnotations((v) => !v)}>
              {t('comicDrama.panelEditor.annotations', '标注')}
            </Button>
            <Button variant={showEffects ? 'default' : 'ghost'} size="sm" onClick={() => setShowEffects((v) => !v)}>
              {t('comicDrama.panelEditor.effects', '特效')}
            </Button>

            {/* Bubble toggle */}
            <div className="flex items-center gap-2">
              <span className="text-gray-500 text-xs">{t('comicDrama.panelEditor.showBubbles')}</span>
              <Switch checked={showBubbles} onCheckedChange={setShowBubbles} />
            </div>
          </div>

          {/* Canvas preview */}
          <div className="flex flex-1 items-center justify-center overflow-auto bg-gray-200/50 p-4">
            {isRendering && <Spinner className="mr-2 h-4 w-4" />}
            {!selectedTemplate ? (
              <div className="text-center text-gray-400">
                <p>{t('comicDrama.panelEditor.selectLayout')}</p>
              </div>
            ) : (
              <canvas ref={canvasRef} className="shadow-lg" style={{ imageRendering: 'auto' }} />
            )}
          </div>
        </div>
      </div>

      {/* ===== Bottom toolbar ===== */}
      <div className="flex items-center gap-4 border-t px-6 py-3">
        {/* Export dropdown */}
        <Popover>
          <PopoverTrigger asChild>
            <Button disabled={isExporting || !selectedTemplate}>
              {isExporting ? t('comicDrama.panelEditor.exporting') : t('comicDrama.panelEditor.export')}
            </Button>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-40 p-1">
            {EXPORT_FORMATS.map((fmt) => (
              <button
                key={fmt.id}
                type="button"
                className="w-full rounded px-3 py-1.5 text-left text-sm hover:bg-gray-100"
                onClick={() => handleExport(fmt.id)}>
                {t(fmt.labelKey)}
              </button>
            ))}
          </PopoverContent>
        </Popover>

        {/* Page size */}
        <div className="flex items-center gap-2">
          <span className="text-gray-500 text-xs">{t('comicDrama.panelEditor.pageSize')}</span>
          <Select value={pageSizeId} onValueChange={setPageSizeId}>
            <SelectTrigger className="h-8 w-28 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PAGE_SIZES.map((size) => (
                <SelectItem key={size.id} value={size.id}>
                  {t(size.labelKey)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Gutter width */}
        <div className="flex items-center gap-2">
          <span className="text-gray-500 text-xs">{t('comicDrama.panelEditor.gutter')}</span>
          <Slider
            value={[gutter]}
            onValueChange={(val: number[]) => setGutter(val[0])}
            min={0}
            max={24}
            step={2}
            className="w-24"
          />
          <span className="text-gray-400 text-xs">{gutter}px</span>
        </div>
      </div>

      {/* ===== Expandable right-side tool panels ===== */}
      {(showEffects || showAnnotations) && (
        <div className="flex max-h-[350px] overflow-auto border-t">
          {showEffects && (
            <div className="flex-1 border-r">
              <EffectsLibrary
                onApplyEffect={(effectId, params) => {
                  logger.info('Effect applied', { effectId, params })
                }}
              />
            </div>
          )}
          {showAnnotations && (
            <div className="flex-1">
              <AnnotationLayer canvasWidth={currentPageSize.width} canvasHeight={currentPageSize.height} />
            </div>
          )}
        </div>
      )}

      {/* ===== Precision editing panels (below toolbar) ===== */}
      <div className="flex border-t">
        <div className="max-h-[300px] flex-1 overflow-auto border-r">
          <PanelPrecisionEditor />
        </div>
        <div className="max-h-[300px] flex-1 overflow-auto">
          <LayoutPrecisionPanel />
        </div>
      </div>
    </div>
  )
}

export default PanelEditor
