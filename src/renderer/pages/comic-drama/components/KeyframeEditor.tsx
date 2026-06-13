import {
  Button,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Slider,
  Tooltip
} from '@cherrystudio/ui'
import {
  CheckSquare,
  Diamond,
  GitBranch,
  Maximize2,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Square
} from 'lucide-react'
import type { FC } from 'react'
import { useCallback, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

const TRANSITION_TYPES = [
  'none',
  'fade',
  'dissolve',
  'slide-left',
  'slide-right',
  'slide-up',
  'slide-down',
  'zoom-in',
  'zoom-out',
  'wipe',
  'blur',
  'flip'
] as const

const EASING_CURVES = [
  { key: 'linear', label: 'Linear' },
  { key: 'ease-in', label: 'Ease In' },
  { key: 'ease-out', label: 'Ease Out' },
  { key: 'ease-in-out', label: 'Ease In-Out' },
  { key: 'bounce', label: 'Bounce' },
  { key: 'elastic', label: 'Elastic' },
  { key: 'back', label: 'Back' },
  { key: 'spring', label: 'Spring' },
  { key: 'cubic-bezier', label: 'Cubic Bezier' },
  { key: 'expo-in', label: 'Expo In' },
  { key: 'circ-out', label: 'Circ Out' },
  { key: 'steps', label: 'Steps' }
] as const

interface Keyframe {
  id: string
  index: number
  duration: number // ms
  transition: string
  transitionDuration: number // ms
  easing: string
  hasCustomParams: boolean
  subtitleOffset: number // ms
  audioFadeIn: number // ms
  audioFadeOut: number // ms
}

interface KeyframeEditorProps {
  frames?: Keyframe[]
  onFramesChange?: (frames: Keyframe[]) => void
}

const createDefaultFrame = (index: number): Keyframe => ({
  id: `frame-${index}`,
  index,
  duration: 2000,
  transition: 'none',
  transitionDuration: 500,
  easing: 'ease-in-out',
  hasCustomParams: false,
  subtitleOffset: 0,
  audioFadeIn: 0,
  audioFadeOut: 0
})

const DEFAULT_FRAMES: Keyframe[] = Array.from({ length: 12 }, (_, i) => createDefaultFrame(i))

const KeyframeEditor: FC<KeyframeEditorProps> = ({ frames: extFrames, onFramesChange }) => {
  const { t } = useTranslation()
  const [frames, setFrames] = useState<Keyframe[]>(extFrames ?? DEFAULT_FRAMES)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [playheadPos, setPlayheadPos] = useState(0) // 0-100 percentage
  const [isPlaying, setIsPlaying] = useState(false)
  const timelineRef = useRef<HTMLDivElement>(null)
  const animRef = useRef<number>(0)

  const totalDuration = useMemo(() => frames.reduce((sum, f) => sum + f.duration, 0), [frames])
  const selectedFrame = useMemo(() => frames.find((f) => selectedIds.has(f.id)), [frames, selectedIds])

  const updateFrames = useCallback(
    (next: Keyframe[]) => {
      setFrames(next)
      onFramesChange?.(next)
    },
    [onFramesChange]
  )

  const updateFrame = useCallback(
    (id: string, patch: Partial<Keyframe>) => {
      updateFrames(frames.map((f) => (f.id === id ? { ...f, ...patch } : f)))
    },
    [frames, updateFrames]
  )

  // Playback
  const togglePlay = useCallback(() => {
    if (isPlaying) {
      setIsPlaying(false)
      cancelAnimationFrame(animRef.current)
      return
    }
    setIsPlaying(true)
    let startTs: number | null = null
    const startPct = playheadPos
    const tick = (ts: number) => {
      if (!startTs) startTs = ts
      const elapsed = ts - startTs
      const pct = (startPct + (elapsed / totalDuration) * 100) % 100
      setPlayheadPos(pct)
      if (pct < startPct && elapsed > 0) {
        setIsPlaying(false)
        setPlayheadPos(0)
        return
      }
      animRef.current = requestAnimationFrame(tick)
    }
    animRef.current = requestAnimationFrame(tick)
  }, [isPlaying, playheadPos, totalDuration])

  const selectFrame = (id: string, multi: boolean) => {
    if (multi) {
      const next = new Set(selectedIds)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      setSelectedIds(next)
    } else {
      setSelectedIds(new Set([id]))
    }
  }

  // Batch operations
  const selectAll = () => setSelectedIds(new Set(frames.map((f) => f.id)))
  const invertSelection = () => {
    const next = new Set<string>()
    frames.forEach((f) => {
      if (!selectedIds.has(f.id)) next.add(f.id)
    })
    setSelectedIds(next)
  }

  const batchSetDuration = () => {
    if (selectedIds.size === 0) return
    const avg =
      Array.from(selectedIds)
        .map((id) => frames.find((f) => f.id === id)!.duration)
        .reduce((a, b) => a + b, 0) / selectedIds.size
    updateFrames(frames.map((f) => (selectedIds.has(f.id) ? { ...f, duration: Math.round(avg) } : f)))
  }

  const uniformDistribute = () => {
    const perFrame = Math.round(totalDuration / frames.length)
    updateFrames(frames.map((f) => ({ ...f, duration: perFrame })))
  }

  const batchApplyTransition = (transition: string) => {
    if (selectedIds.size === 0) return
    updateFrames(frames.map((f) => (selectedIds.has(f.id) ? { ...f, transition } : f)))
  }

  const batchApplyEasing = (easing: string) => {
    if (selectedIds.size === 0) return
    updateFrames(frames.map((f) => (selectedIds.has(f.id) ? { ...f, easing } : f)))
  }

  // Compute cumulative offsets for timeline rendering
  const frameOffsets = useMemo(() => {
    const offsets: { id: string; startPct: number; widthPct: number }[] = []
    let acc = 0
    for (const f of frames) {
      const w = (f.duration / totalDuration) * 100
      offsets.push({ id: f.id, startPct: acc, widthPct: w })
      acc += w
    }
    return offsets
  }, [frames, totalDuration])

  return (
    <div className="flex h-full flex-col">
      {frames.length === 0 ? (
        <div className="flex h-full items-center justify-center">
          <div className="py-8 text-center text-muted-foreground text-sm">
            {t('comicDrama.keyframeEditor.noKeyframes', '暂无关键帧，请先添加分镜面板')}
          </div>
        </div>
      ) : (
        <>
          {/* Toolbar */}
          <div className="flex items-center gap-1 border-b px-3 py-2">
            <Tooltip content={t('comicDrama.keyframeEditor.selectAll', '全选')}>
              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={selectAll}>
                <CheckSquare className="h-3.5 w-3.5" />
              </Button>
            </Tooltip>
            <Tooltip content={t('comicDrama.keyframeEditor.invertSelection', '反选')}>
              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={invertSelection}>
                <Square className="h-3.5 w-3.5" />
              </Button>
            </Tooltip>
            <div className="mx-1 h-4 w-px bg-gray-200" />
            <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={batchSetDuration}>
              <Maximize2 className="mr-1 h-3 w-3" />
              {t('comicDrama.keyframeEditor.uniformDuration', '统一时长')}
            </Button>
            <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={uniformDistribute}>
              <GitBranch className="mr-1 h-3 w-3" />
              {t('comicDrama.keyframeEditor.distribute', '均匀分配')}
            </Button>
            <div className="mx-1 h-4 w-px bg-gray-200" />
            <Select onValueChange={batchApplyTransition}>
              <SelectTrigger className="h-7 w-28 text-xs">
                <SelectValue placeholder={t('comicDrama.keyframeEditor.batchTransition', '批量转场')} />
              </SelectTrigger>
              <SelectContent>
                {TRANSITION_TYPES.map((tt) => (
                  <SelectItem key={tt} value={tt}>
                    {t(`comicDrama.keyframeEditor.transition_${tt}`, tt)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select onValueChange={batchApplyEasing}>
              <SelectTrigger className="h-7 w-28 text-xs">
                <SelectValue placeholder={t('comicDrama.keyframeEditor.batchEasing', '批量缓动')} />
              </SelectTrigger>
              <SelectContent>
                {EASING_CURVES.map((ec) => (
                  <SelectItem key={ec.key} value={ec.key}>
                    {ec.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Timeline area */}
          <div className="flex flex-1 overflow-hidden">
            {/* Timeline */}
            <div className="flex-1 overflow-x-auto border-r" ref={timelineRef}>
              <div className="relative h-full min-w-[600px] p-4">
                {/* Frame blocks */}
                <div className="relative flex h-16 items-stretch gap-0.5">
                  {frameOffsets.map((fo, i) => {
                    const frame = frames[i]
                    const isSelected = selectedIds.has(fo.id)
                    return (
                      <button
                        key={fo.id}
                        className={`relative flex items-center justify-center rounded border text-xs transition-colors ${
                          isSelected
                            ? 'border-blue-500 bg-blue-100 text-blue-700'
                            : 'border-gray-200 bg-gray-50 text-gray-600 hover:border-blue-300'
                        }`}
                        style={{ width: `${fo.widthPct}%`, minWidth: 32 }}
                        onClick={(e) => selectFrame(fo.id, e.shiftKey)}
                        onDoubleClick={() => {
                          // TODO: open detailed frame editor
                        }}>
                        {frame.hasCustomParams && (
                          <Diamond className="absolute top-1 right-1 h-2.5 w-2.5 text-blue-500" />
                        )}
                        <span className="truncate px-1">{frame.index + 1}</span>
                      </button>
                    )
                  })}
                </div>

                {/* Playhead */}
                <div
                  className="absolute top-2 bottom-2 w-0.5 cursor-col-resize bg-red-500"
                  style={{ left: `${playheadPos}%` }}
                  onMouseDown={(e) => {
                    const _startX = e.clientX
                    const rect = timelineRef.current!.getBoundingClientRect()
                    const onMove = (ev: MouseEvent) => {
                      const pct = Math.max(0, Math.min(100, ((ev.clientX - rect.left) / rect.width) * 100))
                      setPlayheadPos(pct)
                    }
                    const onUp = () => {
                      window.removeEventListener('mousemove', onMove)
                      window.removeEventListener('mouseup', onUp)
                    }
                    window.addEventListener('mousemove', onMove)
                    window.addEventListener('mouseup', onUp)
                  }}>
                  <div className="-left-1.5 -top-1 absolute h-3 w-3 rounded-full bg-red-500" />
                </div>
              </div>
            </div>

            {/* Frame properties panel */}
            <div className="w-56 overflow-y-auto p-3">
              {selectedFrame ? (
                <div className="space-y-3">
                  <h4 className="font-semibold text-gray-700 text-xs">
                    {t('comicDrama.keyframeEditor.frameProps', '帧属性')} #{selectedFrame.index + 1}
                  </h4>

                  {/* Duration */}
                  <div className="space-y-1">
                    <label className="text-gray-600 text-xs">
                      {t('comicDrama.keyframeEditor.duration', '持续时间')}
                    </label>
                    <div className="flex items-center gap-1">
                      <Input
                        type="number"
                        className="h-7 flex-1 text-xs"
                        value={selectedFrame.duration}
                        min={100}
                        step={100}
                        onChange={(e) => updateFrame(selectedFrame.id, { duration: Number(e.target.value) })}
                      />
                      <span className="text-gray-400 text-xs">ms</span>
                    </div>
                  </div>

                  {/* Transition */}
                  <div className="space-y-1">
                    <label className="text-gray-600 text-xs">
                      {t('comicDrama.keyframeEditor.transition', '转场类型')}
                    </label>
                    <Select
                      value={selectedFrame.transition}
                      onValueChange={(v) => updateFrame(selectedFrame.id, { transition: v })}>
                      <SelectTrigger className="h-7 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {TRANSITION_TYPES.map((tt) => (
                          <SelectItem key={tt} value={tt}>
                            {t(`comicDrama.keyframeEditor.transition_${tt}`, tt)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Transition duration */}
                  {selectedFrame.transition !== 'none' && (
                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <label className="text-gray-500 text-xs">
                          {t('comicDrama.keyframeEditor.transitionDuration', '转场时长')}
                        </label>
                        <Input
                          type="number"
                          className="h-6 w-14 text-xs"
                          value={selectedFrame.transitionDuration}
                          min={100}
                          max={2000}
                          step={50}
                          onChange={(e) =>
                            updateFrame(selectedFrame.id, { transitionDuration: Number(e.target.value) })
                          }
                        />
                      </div>
                      <Slider
                        value={[selectedFrame.transitionDuration]}
                        onValueChange={([v]) => updateFrame(selectedFrame.id, { transitionDuration: v })}
                        min={100}
                        max={2000}
                        step={50}
                      />
                    </div>
                  )}

                  {/* Easing */}
                  <div className="space-y-1">
                    <label className="text-gray-600 text-xs">{t('comicDrama.keyframeEditor.easing', '缓动曲线')}</label>
                    <Select
                      value={selectedFrame.easing}
                      onValueChange={(v) => updateFrame(selectedFrame.id, { easing: v })}>
                      <SelectTrigger className="h-7 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {EASING_CURVES.map((ec) => (
                          <SelectItem key={ec.key} value={ec.key}>
                            {ec.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Subtitle offset */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <label className="text-gray-600 text-xs">
                        {t('comicDrama.keyframeEditor.subtitleOffset', '字幕偏移')}
                      </label>
                      <div className="flex items-center gap-1">
                        <Input
                          type="number"
                          className="h-6 w-14 text-xs"
                          value={selectedFrame.subtitleOffset}
                          step={50}
                          onChange={(e) => updateFrame(selectedFrame.id, { subtitleOffset: Number(e.target.value) })}
                        />
                        <span className="text-gray-400 text-xs">ms</span>
                      </div>
                    </div>
                  </div>

                  {/* Audio fades */}
                  <div className="space-y-2">
                    <span className="font-medium text-gray-600 text-xs">
                      {t('comicDrama.keyframeEditor.audioFade', '音频淡入/淡出')}
                    </span>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-0.5">
                        <label className="text-gray-400 text-xs">{t('comicDrama.keyframeEditor.fadeIn', '淡入')}</label>
                        <Input
                          type="number"
                          className="h-6 text-xs"
                          value={selectedFrame.audioFadeIn}
                          min={0}
                          step={50}
                          onChange={(e) => updateFrame(selectedFrame.id, { audioFadeIn: Number(e.target.value) })}
                        />
                      </div>
                      <div className="space-y-0.5">
                        <label className="text-gray-400 text-xs">
                          {t('comicDrama.keyframeEditor.fadeOut', '淡出')}
                        </label>
                        <Input
                          type="number"
                          className="h-6 text-xs"
                          value={selectedFrame.audioFadeOut}
                          min={0}
                          step={50}
                          onChange={(e) => updateFrame(selectedFrame.id, { audioFadeOut: Number(e.target.value) })}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex h-full items-center justify-center text-gray-400 text-xs">
                  {t('comicDrama.keyframeEditor.selectFrame', '选择一帧查看属性')}
                </div>
              )}
            </div>
          </div>

          {/* Transport controls */}
          <div className="flex items-center justify-center gap-2 border-t px-3 py-2">
            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setPlayheadPos(0)}>
              <SkipBack className="h-4 w-4" />
            </Button>
            <Button variant={isPlaying ? 'default' : 'outline'} size="icon" className="h-8 w-8" onClick={togglePlay}>
              {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            </Button>
            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setPlayheadPos(100)}>
              <SkipForward className="h-4 w-4" />
            </Button>
          </div>
        </>
      )}
    </div>
  )
}

export default KeyframeEditor
export type { KeyframeEditorProps, Keyframe }
