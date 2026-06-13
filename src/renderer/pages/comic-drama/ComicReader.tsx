import type { FC, KeyboardEvent } from 'react'
import { useState, useEffect, useCallback, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import {
  ChevronLeft,
  ChevronRight,
  Settings,
  ZoomIn,
  ZoomOut,
  Sun,
  Moon,
  Maximize2,
  Minimize2,
  MessageCircle
} from 'lucide-react'

// --- Types ---

type ReadingMode = 'scroll' | 'flip' | 'single'

interface ComicPage {
  id: string
  imageUrl: string
  panels: ComicPanel[]
  branchPoint?: BranchPoint
}

interface ComicPanel {
  id: string
  bounds: { x: number; y: number; width: number; height: number }
  dialogues: { speaker: string; text: string }[]
}

interface BranchPoint {
  id: string
  prompt: string
  choices: { label: string; targetPage: number }[]
}

// --- Mock data ---

const MOCK_PAGES: ComicPage[] = Array.from({ length: 12 }, (_, i) => ({
  id: `page-${i + 1}`,
  imageUrl: `https://placehold.co/800x1200/1a1a2e/e0e0e0?text=Page+${i + 1}`,
  panels: [
    {
      id: `p${i + 1}-1`,
      bounds: { x: 0, y: 0, width: 800, height: 400 },
      dialogues: [{ speaker: '角色A', text: '这是第' + (i + 1) + '页的对白...' }]
    },
    {
      id: `p${i + 1}-2`,
      bounds: { x: 0, y: 400, width: 800, height: 400 },
      dialogues: [{ speaker: '角色B', text: '情节继续发展...' }]
    },
    {
      id: `p${i + 1}-3`,
      bounds: { x: 0, y: 800, width: 800, height: 400 },
      dialogues: []
    }
  ],
  ...(i === 5
    ? {
        branchPoint: {
          id: 'branch-1',
          prompt: '主角该如何选择？',
          choices: [
            { label: '勇往直前', targetPage: 6 },
            { label: '暂时撤退', targetPage: 8 }
          ]
        }
      }
    : {})
}))

const PROGRESS_KEY = (projectId: string) => `comic-reader-progress:${projectId}`

// --- Component ---

const ComicReader: FC = () => {
  const { t } = useTranslation()
  // Use a default projectId; in real usage this would come from useParams or route state
  const projectId = 'default-comic-project'

  // Reading state
  const [pages] = useState<ComicPage[]>(MOCK_PAGES)
  const [currentPage, setCurrentPage] = useState(0)
  const [readingMode, setReadingMode] = useState<ReadingMode>('single')
  const [zoom, setZoom] = useState(1)
  const [isDark, setIsDark] = useState(() => window.matchMedia('(prefers-color-scheme: dark)').matches)
  const [showSettings, setShowSettings] = useState(false)
  const [focusedPanel, setFocusedPanel] = useState<string | null>(null)
  const [hoveredPanel, setHoveredPanel] = useState<string | null>(null)
  const [branchChoice, setBranchChoice] = useState<number | null>(null)
  const [showBranchModal, setShowBranchModal] = useState(false)

  const containerRef = useRef<HTMLDivElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const totalPages = pages.length
  const progressPercent = totalPages > 0 ? Math.round(((currentPage + 1) / totalPages) * 100) : 0

  // --- Restore progress from localStorage ---
  useEffect(() => {
    try {
      const saved = localStorage.getItem(PROGRESS_KEY(projectId))
      if (saved) {
        const parsed = JSON.parse(saved)
        if (typeof parsed.page === 'number' && parsed.page < totalPages) {
          setCurrentPage(parsed.page)
        }
      }
    } catch {
      // ignore corrupt data
    }
  }, [projectId, totalPages])

  // --- Save progress ---
  useEffect(() => {
    try {
      localStorage.setItem(PROGRESS_KEY(projectId), JSON.stringify({ page: currentPage, ts: Date.now() }))
    } catch {
      // ignore quota errors
    }
  }, [currentPage, projectId])

  // --- Keyboard navigation ---
  const handleKeyDown = useCallback(
    (e: KeyboardEvent<HTMLDivElement> | globalThis.KeyboardEvent) => {
      if (focusedPanel) {
        if (e.key === 'Escape') setFocusedPanel(null)
        return
      }
      switch (e.key) {
        case 'ArrowLeft':
          e.preventDefault()
          setCurrentPage((p) => Math.max(0, p - 1))
          break
        case 'ArrowRight':
          e.preventDefault()
          setCurrentPage((p) => Math.min(totalPages - 1, p + 1))
          break
        case 'ArrowUp':
          if (readingMode === 'scroll' && scrollRef.current) {
            scrollRef.current.scrollBy({ top: -200, behavior: 'smooth' })
          }
          break
        case 'ArrowDown':
          if (readingMode === 'scroll' && scrollRef.current) {
            scrollRef.current.scrollBy({ top: 200, behavior: 'smooth' })
          }
          break
        case '+':
        case '=':
          setZoom((z) => Math.min(3, z + 0.25))
          break
        case '-':
          setZoom((z) => Math.max(1, z - 0.25))
          break
      }
    },
    [focusedPanel, totalPages, readingMode]
  )

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown as EventListener)
    return () => window.removeEventListener('keydown', handleKeyDown as EventListener)
  }, [handleKeyDown])

  // --- Zoom ---
  const handleWheel = useCallback((e: React.WheelEvent) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault()
      setZoom((z) => {
        const next = z - e.deltaY * 0.002
        return Math.min(3, Math.max(1, next))
      })
    }
  }, [])

  // --- Branch decision ---
  useEffect(() => {
    const page = pages[currentPage]
    if (page?.branchPoint && branchChoice === null) {
      setShowBranchModal(true)
    }
  }, [currentPage, pages, branchChoice])

  const handleBranchSelect = (targetPage: number, choiceIdx: number) => {
    setBranchChoice(choiceIdx)
    setShowBranchModal(false)
    setCurrentPage(targetPage)
  }

  // --- Progress bar drag ---
  const handleProgressClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
    setCurrentPage(Math.floor(ratio * totalPages))
  }

  const current = pages[currentPage]

  return (
    <div
      ref={containerRef}
      className={`flex h-full flex-col ${isDark ? 'bg-gray-950 text-gray-100' : 'bg-white text-gray-900'}`}
      onWheel={handleWheel}>
      {/* ===== Top Bar ===== */}
      <div
        className={`flex shrink-0 items-center justify-between border-b px-4 py-2 ${
          isDark ? 'border-gray-800 bg-gray-900' : 'border-gray-200 bg-gray-50'
        }`}>
        <div className="flex items-center gap-3">
          <button
            className="rounded px-2 py-1 text-sm hover:bg-gray-200 dark:hover:bg-gray-700"
            onClick={() => window.history.back()}>
            ← {t('comicDrama.reader.back')}
          </button>
          <span className="font-medium text-sm">{t('comicDrama.reader.projectName', { name: projectId })}</span>
        </div>
        <div className="flex items-center gap-2">
          {/* Reading mode toggles */}
          {(['scroll', 'flip', 'single'] as ReadingMode[]).map((mode) => (
            <button
              key={mode}
              className={`rounded px-2 py-1 text-xs ${
                readingMode === mode
                  ? 'bg-blue-600 text-white'
                  : isDark
                    ? 'bg-gray-800 text-gray-300 hover:bg-gray-700'
                    : 'bg-gray-200 text-gray-600 hover:bg-gray-300'
              }`}
              onClick={() => setReadingMode(mode)}>
              {t(`comicDrama.reader.mode.${mode}`)}
            </button>
          ))}
          <div className="mx-2 h-4 w-px bg-gray-400" />
          <button
            className="rounded p-1 hover:bg-gray-200 dark:hover:bg-gray-700"
            onClick={() => setZoom((z) => Math.min(3, z + 0.25))}>
            <ZoomIn size={16} />
          </button>
          <span className="w-12 text-center text-xs">{Math.round(zoom * 100)}%</span>
          <button
            className="rounded p-1 hover:bg-gray-200 dark:hover:bg-gray-700"
            onClick={() => setZoom((z) => Math.max(1, z - 0.25))}>
            <ZoomOut size={16} />
          </button>
          <div className="mx-2 h-4 w-px bg-gray-400" />
          <button
            className="rounded p-1 hover:bg-gray-200 dark:hover:bg-gray-700"
            onClick={() => setIsDark((d) => !d)}
            title={isDark ? t('comicDrama.reader.lightMode') : t('comicDrama.reader.darkMode')}>
            {isDark ? <Sun size={16} /> : <Moon size={16} />}
          </button>
          <button
            className="rounded p-1 hover:bg-gray-200 dark:hover:bg-gray-700"
            onClick={() => setShowSettings((s) => !s)}>
            <Settings size={16} />
          </button>
        </div>
      </div>

      {/* ===== Settings Panel (collapsible) ===== */}
      {showSettings && (
        <div
          className={`flex shrink-0 items-center gap-4 border-b px-4 py-2 text-xs ${
            isDark ? 'border-gray-800 bg-gray-900/80' : 'border-gray-200 bg-gray-50'
          }`}>
          <span>{t('comicDrama.reader.currentPage', { current: currentPage + 1, total: totalPages })}</span>
          <span>{t('comicDrama.reader.branchInfo', { reached: branchChoice !== null ? '1' : '0', total: '2' })}</span>
        </div>
      )}

      {/* ===== Main Content Area ===== */}
      <div className="relative flex-1 overflow-hidden">
        {/* Scroll Mode */}
        {readingMode === 'scroll' && (
          <div
            ref={scrollRef}
            className="flex h-full flex-col items-center gap-2 overflow-y-auto p-4"
            style={{ scrollBehavior: 'smooth' }}>
            {pages.map((page, idx) => (
              <div
                key={page.id}
                className="relative"
                style={{ transform: `scale(${zoom})`, transformOrigin: 'top center' }}>
                <img src={page.imageUrl} alt={`Page ${idx + 1}`} className="rounded shadow-lg" loading="lazy" />
                {/* Panel overlays for dialogue bubbles */}
                {page.panels.map((panel) => (
                  <div
                    key={panel.id}
                    className="absolute cursor-pointer rounded border border-transparent hover:border-blue-400/50"
                    style={{
                      left: panel.bounds.x / 8 + '%',
                      top: panel.bounds.y / 12 + '%',
                      width: panel.bounds.width / 8 + '%',
                      height: panel.bounds.height / 12 + '%'
                    }}
                    onMouseEnter={() => setHoveredPanel(panel.id)}
                    onMouseLeave={() => setHoveredPanel(null)}
                    onClick={() => setFocusedPanel(panel.id)}>
                    {hoveredPanel === panel.id && panel.dialogues.length > 0 && (
                      <div
                        className={`absolute right-0 bottom-0 left-0 rounded-b p-1 text-xs ${
                          isDark ? 'bg-gray-800/90 text-gray-200' : 'bg-white/90 text-gray-800'
                        }`}>
                        {panel.dialogues.map((d, di) => (
                          <p key={di}>
                            <strong>{d.speaker}:</strong> {d.text}
                          </p>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ))}
          </div>
        )}

        {/* Flip Mode */}
        {readingMode === 'flip' && (
          <div className="flex h-full items-center justify-center overflow-hidden">
            <div className="relative" style={{ transform: `scale(${zoom})`, transformOrigin: 'center center' }}>
              <img
                src={current?.imageUrl}
                alt={`Page ${currentPage + 1}`}
                className="max-h-[80vh] rounded shadow-2xl transition-transform duration-300"
                style={{
                  transform: `perspective(1200px) rotateY(${currentPage % 2 === 0 ? 2 : -2}deg)`
                }}
              />
              {/* Panel overlays */}
              {current?.panels.map((panel) => (
                <div
                  key={panel.id}
                  className="absolute cursor-pointer rounded border border-transparent hover:border-blue-400/50"
                  style={{
                    left: panel.bounds.x / 8 + '%',
                    top: panel.bounds.y / 12 + '%',
                    width: panel.bounds.width / 8 + '%',
                    height: panel.bounds.height / 12 + '%'
                  }}
                  onMouseEnter={() => setHoveredPanel(panel.id)}
                  onMouseLeave={() => setHoveredPanel(null)}
                  onClick={() => setFocusedPanel(panel.id)}>
                  {hoveredPanel === panel.id && panel.dialogues.length > 0 && (
                    <div
                      className={`absolute right-0 bottom-0 left-0 rounded-b p-1 text-xs ${
                        isDark ? 'bg-gray-800/90 text-gray-200' : 'bg-white/90 text-gray-800'
                      }`}>
                      {panel.dialogues.map((d, di) => (
                        <p key={di}>
                          <strong>{d.speaker}:</strong> {d.text}
                        </p>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Single Page Mode */}
        {readingMode === 'single' && (
          <div className="flex h-full items-center justify-center overflow-hidden">
            <div className="relative" style={{ transform: `scale(${zoom})`, transformOrigin: 'center center' }}>
              <img
                src={current?.imageUrl}
                alt={`Page ${currentPage + 1}`}
                className="max-h-[85vh] rounded shadow-2xl"
              />
              {/* Panel overlays */}
              {current?.panels.map((panel) => (
                <div
                  key={panel.id}
                  className="absolute cursor-pointer rounded border border-transparent hover:border-blue-400/50"
                  style={{
                    left: panel.bounds.x / 8 + '%',
                    top: panel.bounds.y / 12 + '%',
                    width: panel.bounds.width / 8 + '%',
                    height: panel.bounds.height / 12 + '%'
                  }}
                  onMouseEnter={() => setHoveredPanel(panel.id)}
                  onMouseLeave={() => setHoveredPanel(null)}
                  onClick={() => setFocusedPanel(panel.id)}>
                  {hoveredPanel === panel.id && panel.dialogues.length > 0 && (
                    <div
                      className={`absolute right-0 bottom-0 left-0 rounded-b p-1 text-xs ${
                        isDark ? 'bg-gray-800/90 text-gray-200' : 'bg-white/90 text-gray-800'
                      }`}>
                      {panel.dialogues.map((d, di) => (
                        <p key={di}>
                          <strong>{d.speaker}:</strong> {d.text}
                        </p>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ===== Panel Focus Overlay ===== */}
        {focusedPanel &&
          (() => {
            const panel = current?.panels.find((p) => p.id === focusedPanel)
            if (!panel) return null
            return (
              <div
                className="absolute inset-0 z-50 flex items-center justify-center bg-black/80"
                onClick={() => setFocusedPanel(null)}>
                <div className="relative max-h-[90vh] max-w-[90vw] overflow-hidden rounded-lg">
                  <img
                    src={current?.imageUrl}
                    alt="Focused panel"
                    className="h-full w-full object-cover"
                    style={{
                      objectPosition: `${panel.bounds.x / 8}% ${panel.bounds.y / 12}%`
                    }}
                  />
                  {/* Dialogue overlay */}
                  {panel.dialogues.length > 0 && (
                    <div className="absolute right-0 bottom-0 left-0 bg-black/70 p-3">
                      {panel.dialogues.map((d, i) => (
                        <div key={i} className="flex items-start gap-2 text-sm text-white">
                          <MessageCircle size={14} className="mt-0.5 shrink-0 text-blue-400" />
                          <span>
                            <strong>{d.speaker}:</strong> {d.text}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                  <button
                    className="absolute top-2 right-2 rounded-full bg-black/50 p-1 text-white hover:bg-black/70"
                    onClick={(e) => {
                      e.stopPropagation()
                      setFocusedPanel(null)
                    }}>
                    <Minimize2 size={16} />
                  </button>
                </div>
              </div>
            )
          })()}

        {/* ===== Branch Decision Modal ===== */}
        {showBranchModal && current?.branchPoint && (
          <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/60">
            <div
              className={`mx-4 max-w-md rounded-xl p-6 shadow-2xl ${
                isDark ? 'bg-gray-900 text-gray-100' : 'bg-white text-gray-900'
              }`}>
              <h3 className="mb-1 font-bold text-lg">{t('comicDrama.reader.branch.decision')}</h3>
              <p className="mb-4 text-gray-500 text-sm">{current.branchPoint.prompt}</p>
              <div className="flex flex-col gap-3">
                {current.branchPoint.choices.map((choice, idx) => (
                  <button
                    key={idx}
                    className="rounded-lg border border-blue-500/30 bg-blue-50 px-4 py-3 text-left font-medium text-blue-700 text-sm transition-colors hover:bg-blue-100 dark:bg-blue-900/30 dark:text-blue-300 dark:hover:bg-blue-900/50"
                    onClick={() => handleBranchSelect(choice.targetPage, idx)}>
                    {choice.label}
                  </button>
                ))}
              </div>
              <p className="mt-3 text-center text-gray-400 text-xs">{t('comicDrama.reader.branch.hint')}</p>
            </div>
          </div>
        )}
      </div>

      {/* ===== Bottom Control Bar ===== */}
      <div
        className={`flex shrink-0 items-center gap-3 border-t px-4 py-2 ${
          isDark ? 'border-gray-800 bg-gray-900' : 'border-gray-200 bg-gray-50'
        }`}>
        {/* Prev */}
        <button
          className="rounded p-1 disabled:opacity-30"
          disabled={currentPage === 0}
          onClick={() => setCurrentPage((p) => Math.max(0, p - 1))}>
          <ChevronLeft size={20} />
        </button>

        {/* Page counter */}
        <span className="w-16 text-center text-sm tabular-nums">
          {currentPage + 1}/{totalPages}
        </span>

        {/* Next */}
        <button
          className="rounded p-1 disabled:opacity-30"
          disabled={currentPage >= totalPages - 1}
          onClick={() => setCurrentPage((p) => Math.min(totalPages - 1, p + 1))}>
          <ChevronRight size={20} />
        </button>

        {/* Progress bar */}
        <div className="flex-1 cursor-pointer" onClick={handleProgressClick}>
          <div className={`h-2 rounded-full ${isDark ? 'bg-gray-700' : 'bg-gray-200'}`}>
            <div
              className="h-2 rounded-full bg-blue-500 transition-all duration-200"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        {/* Percent */}
        <span className="w-10 text-right text-gray-500 text-xs tabular-nums">{progressPercent}%</span>

        {/* Fullscreen hint */}
        <button
          className="rounded p-1 hover:bg-gray-200 dark:hover:bg-gray-700"
          onClick={() => {
            containerRef.current?.requestFullscreen?.()
          }}
          title={t('comicDrama.reader.fullscreen')}>
          <Maximize2 size={16} />
        </button>
      </div>
    </div>
  )
}

export default ComicReader
