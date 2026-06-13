/**
 * @file TimelineEditor — Phase 3 core timeline editing UI.
 *
 * Provides a professional video-editor–style timeline with 4 tracks
 * (Video, Audio/TTS, BGM, Subtitle), playback controls, preview canvas,
 * and integration with TTS / img2vid / video-rendering services.
 */
import {
  Badge,
  Button,
  Input,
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
import type { StoryboardPanel, Dialogue } from '@shared/data/types/comicDrama'
import { getTransitions, type Transition } from '@renderer/services/comicDrama/transitions'
import {
  getAvailableVoices,
  batchSynthesize,
  type TtsVoice,
  type TtsResult
} from '@renderer/services/comicDrama/ttsService'
import { getBgmLibrary, type BgmTrack } from '@renderer/services/comicDrama/bgmService'
import { generateSubtitles, autoTimeDialogues, type SubtitleCue } from '@renderer/services/comicDrama/subtitleService'
import type { VideoRenderProgress } from '@renderer/services/comicDrama/videoRenderer'
import KeyframeEditor from './components/KeyframeEditor'
import FrameInterpolationPanel from './components/FrameInterpolationPanel'
import VoiceCastPanel from './components/VoiceCastPanel'
import ExportConfigPanel from './components/ExportConfigPanel'

const logger = loggerService.withContext('TimelineEditor')

// ---------------------------------------------------------------------------
// Local types
// ---------------------------------------------------------------------------

/** A single frame on the video track */
export interface TimelineFrame {
  id: string
  panelIndex: number
  imageUrl: string
  durationMs: number
  transitionId: string | null // transition applied *after* this frame
  enableImg2Vid: boolean
}

/** A clip on the audio (TTS) track */
export interface AudioClip {
  id: string
  panelIndex: number
  characterName: string
  text: string
  startTimeMs: number
  durationMs: number
  audioUrl: string | null
  volume: number // 0-1
  voiceId: string | null
}

/** Aggregate timeline state */
export interface TimelineState {
  frames: TimelineFrame[]
  audioClips: AudioClip[]
  bgmTrack: BgmTrack | null
  subtitleCues: SubtitleCue[]
  currentTimeMs: number
  isPlaying: boolean
  durationMs: number
  zoom: number // px per second
  selectedFrameIndex: number | null
}

export interface TimelineEditorProps {
  panels: StoryboardPanel[]
  /** Map from panel index → image data URL */
  panelImages: Map<number, string>
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const DEFAULT_ZOOM = 80 // px per second
const MIN_ZOOM = 20
const MAX_ZOOM = 300
const TRACK_HEIGHT = 56
const RULER_HEIGHT = 28
const PLAYHEAD_COLOR = '#ef4444'
const DEFAULT_FRAME_DURATION_MS = 3000

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Format milliseconds as MM:SS.ms */
function formatTimecode(ms: number): string {
  const totalSec = ms / 1000
  const min = Math.floor(totalSec / 60)
  const sec = Math.floor(totalSec % 60)
  const frac = Math.floor((ms % 1000) / 10)
  return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}.${String(frac).padStart(2, '0')}`
}

/** Sum of frame durations from index 0 up to (but not including) `endIdx`. */
function cumulativeDuration(frames: readonly { durationMs: number }[], endIdx: number): number {
  let t = 0
  for (let i = 0; i < endIdx; i++) t += frames[i].durationMs
  return t
}

/** Derive timeline frames from panels + images */
function buildInitialFrames(panels: StoryboardPanel[], panelImages: Map<number, string>): TimelineFrame[] {
  return panels.map((panel, idx) => ({
    id: `frame-${idx}`,
    panelIndex: idx,
    imageUrl: panelImages.get(idx) ?? '',
    durationMs: DEFAULT_FRAME_DURATION_MS,
    transitionId: idx < panels.length - 1 ? 'fade' : null,
    enableImg2Vid: false
  }))
}

/** Derive audio clips from panel dialogues */
function buildAudioClips(panels: StoryboardPanel[], durationMs: number): AudioClip[] {
  const clips: AudioClip[] = []
  let t = 0
  for (const panel of panels) {
    for (const d of panel.dialogue) {
      const dur = Math.max(1000, Math.round(d.text.length * 200)) // rough estimate
      clips.push({
        id: `clip-${clips.length}`,
        panelIndex: panels.indexOf(panel),
        characterName: d.characterId,
        text: d.text,
        startTimeMs: t,
        durationMs: dur,
        audioUrl: null,
        volume: 1,
        voiceId: null
      })
      t += dur + 200 // small gap
    }
    t += DEFAULT_FRAME_DURATION_MS - 500 // advance past remaining frame duration
  }
  return clips
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

/** Time ruler with second markers */
const TimeRuler: FC<{
  durationMs: number
  zoom: number
  scrollLeft: number
  width: number
  currentTimeMs: number
  onSeek: (ms: number) => void
}> = ({ durationMs, zoom, scrollLeft, width, currentTimeMs, onSeek }) => {
  const { t } = useTranslation()
  const totalPx = (durationMs / 1000) * zoom
  const tickInterval = zoom < 50 ? 10 : zoom < 100 ? 5 : 1 // seconds between ticks

  const ticks: Array<{ x: number; label: string }> = []
  for (let sec = 0; sec <= durationMs / 1000; sec += tickInterval) {
    const x = sec * zoom - scrollLeft
    if (x >= -50 && x <= width + 50) {
      const min = Math.floor(sec / 60)
      const s = Math.floor(sec % 60)
      ticks.push({ x, label: `${min}:${String(s).padStart(2, '0')}` })
    }
  }

  const handleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const x = e.clientX - rect.left + scrollLeft
    const ms = Math.max(0, (x / zoom) * 1000)
    onSeek(ms)
  }

  return (
    <div
      className="relative flex-shrink-0 select-none border-b bg-gray-50"
      style={{ height: RULER_HEIGHT, cursor: 'pointer' }}
      onClick={handleClick}>
      {ticks.map((tick) => (
        <div key={tick.label + tick.x} className="absolute top-0" style={{ left: tick.x }}>
          <div className="h-2 w-px bg-gray-400" />
          <span className="text-[9px] text-gray-500">{tick.label}</span>
        </div>
      ))}
    </div>
  )
}

/** Playhead indicator */
const Playhead: FC<{
  currentTimeMs: number
  durationMs: number
  zoom: number
  scrollLeft: number
  height: number
}> = ({ currentTimeMs, durationMs, zoom, scrollLeft, height }) => {
  const x = (currentTimeMs / 1000) * zoom - scrollLeft
  if (x < -2) return null
  return (
    <div className="pointer-events-none absolute top-0 z-20" style={{ left: x - 1, height }}>
      <div className="-translate-x-1/2 h-3 w-3 rounded-b-full" style={{ background: PLAYHEAD_COLOR }} />
      <div className="w-0.5" style={{ height: height - 12, background: PLAYHEAD_COLOR }} />
    </div>
  )
}

/** Single track clip block */
const ClipBlock: FC<{
  label: string
  startTimeMs: number
  durationMs: number
  totalDurationMs: number
  color: string
  selected?: boolean
  onClick?: () => void
}> = ({ label, startTimeMs, durationMs, totalDurationMs, color, selected, onClick }) => {
  const leftPct = totalDurationMs > 0 ? (startTimeMs / totalDurationMs) * 100 : 0
  const widthPct = totalDurationMs > 0 ? (durationMs / totalDurationMs) * 100 : 0

  return (
    <button
      type="button"
      className={`absolute top-1 bottom-1 overflow-hidden truncate rounded px-1.5 text-[10px] text-white transition-shadow ${
        selected ? 'ring-2 ring-blue-400' : ''
      }`}
      style={{ left: `${leftPct}%`, width: `${widthPct}%`, backgroundColor: color }}
      onClick={onClick}>
      {label}
    </button>
  )
}

/** Video track — frame thumbnails */
const VideoTrack: FC<{
  frames: TimelineFrame[]
  durationMs: number
  selectedIndex: number | null
  onSelect: (idx: number) => void
}> = ({ frames, durationMs, selectedIndex, onSelect }) => {
  const { t } = useTranslation()
  let offset = 0

  return (
    <div className="relative flex-shrink-0 border-b" style={{ height: TRACK_HEIGHT }}>
      <span className="absolute top-0.5 left-1 z-10 font-semibold text-[9px] text-gray-400 uppercase">
        {t('comicDrama.timelineEditor.trackVideo')}
      </span>
      <div className="h-full px-0.5 pt-4">
        {frames.map((frame, idx) => {
          const start = offset
          offset += frame.durationMs
          return (
            <ClipBlock
              key={frame.id}
              label={frame.imageUrl ? `#${idx + 1}` : `#${idx + 1} (${t('comicDrama.timelineEditor.noImage')})`}
              startTimeMs={start}
              durationMs={frame.durationMs}
              totalDurationMs={durationMs}
              color={frame.imageUrl ? '#6366f1' : '#94a3b8'}
              selected={selectedIndex === idx}
              onClick={() => onSelect(idx)}
            />
          )
        })}
      </div>
    </div>
  )
}

/** Audio (TTS) track */
const AudioTrack: FC<{
  clips: AudioClip[]
  durationMs: number
  onClipClick?: (id: string) => void
}> = ({ clips, durationMs, onClipClick }) => {
  const { t } = useTranslation()
  return (
    <div className="relative flex-shrink-0 border-b" style={{ height: TRACK_HEIGHT }}>
      <span className="absolute top-0.5 left-1 z-10 font-semibold text-[9px] text-gray-400 uppercase">
        {t('comicDrama.timelineEditor.trackAudio')}
      </span>
      <div className="h-full px-0.5 pt-4">
        {clips.map((clip) => (
          <ClipBlock
            key={clip.id}
            label={`${clip.characterName}: ${clip.text.slice(0, 12)}`}
            startTimeMs={clip.startTimeMs}
            durationMs={clip.durationMs}
            totalDurationMs={durationMs}
            color={clip.audioUrl ? '#22c55e' : '#86efac'}
            onClick={() => onClipClick?.(clip.id)}
          />
        ))}
      </div>
    </div>
  )
}

/** BGM track */
const BgmTrackView: FC<{
  track: BgmTrack | null
  durationMs: number
}> = ({ track, durationMs }) => {
  const { t } = useTranslation()
  return (
    <div className="relative flex-shrink-0 border-b" style={{ height: TRACK_HEIGHT }}>
      <span className="absolute top-0.5 left-1 z-10 font-semibold text-[9px] text-gray-400 uppercase">
        {t('comicDrama.timelineEditor.trackBgm')}
      </span>
      <div className="h-full px-0.5 pt-4">
        {track && (
          <ClipBlock
            label={track.name}
            startTimeMs={0}
            durationMs={durationMs}
            totalDurationMs={durationMs}
            color="#3b82f6"
          />
        )}
      </div>
    </div>
  )
}

/** Subtitle track */
const SubtitleTrackView: FC<{
  cues: SubtitleCue[]
  durationMs: number
}> = ({ cues, durationMs }) => {
  const { t } = useTranslation()
  return (
    <div className="relative flex-shrink-0" style={{ height: TRACK_HEIGHT }}>
      <span className="absolute top-0.5 left-1 z-10 font-semibold text-[9px] text-gray-400 uppercase">
        {t('comicDrama.timelineEditor.trackSubtitle')}
      </span>
      <div className="h-full px-0.5 pt-4">
        {cues.map((cue) => (
          <ClipBlock
            key={cue.index}
            label={cue.text.slice(0, 16)}
            startTimeMs={cue.startTimeMs}
            durationMs={cue.endTimeMs - cue.startTimeMs}
            totalDurationMs={durationMs}
            color="#eab308"
          />
        ))}
      </div>
    </div>
  )
}

/** Canvas-based frame preview */
const PreviewCanvas: FC<{
  imageUrl: string | null
}> = ({ imageUrl }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const { t } = useTranslation()

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !imageUrl) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      canvas.width = 1920
      canvas.height = 1080
      ctx.clearRect(0, 0, 1920, 1080)
      ctx.drawImage(img, 0, 0, 1920, 1080)
    }
    img.src = imageUrl
  }, [imageUrl])

  if (!imageUrl) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-black text-gray-500 text-sm">
        {t('comicDrama.timelineEditor.noPreview')}
      </div>
    )
  }

  return <canvas ref={canvasRef} className="h-full w-full bg-black object-contain" style={{ aspectRatio: '16/9' }} />
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

const TimelineEditor: FC<TimelineEditorProps> = ({ panels, panelImages }) => {
  const { t } = useTranslation()

  // ---- Core state ----
  const [frames, setFrames] = useState<TimelineFrame[]>(() => buildInitialFrames(panels, panelImages))
  const [audioClips, setAudioClips] = useState<AudioClip[]>(() => buildAudioClips(panels, 0))
  const [bgmTrack, setBgmTrack] = useState<BgmTrack | null>(null)
  const [subtitleCues, setSubtitleCues] = useState<SubtitleCue[]>([])
  const [currentTimeMs, setCurrentTimeMs] = useState(0)
  const [isPlaying, setIsPlaying] = useState(false)
  const [zoom, setZoom] = useState(DEFAULT_ZOOM)
  const [selectedFrameIndex, setSelectedFrameIndex] = useState<number | null>(null)
  const [volume, setVolume] = useState(1)
  const [scrollLeft, setScrollLeft] = useState(0)

  // ---- Panel toggles for integrated components ----
  const [showKeyframeEditor, setShowKeyframeEditor] = useState(false)
  const [showFrameInterpolation, setShowFrameInterpolation] = useState(false)
  const [showVoiceCast, setShowVoiceCast] = useState(false)
  const [showExportConfig, setShowExportConfig] = useState(false)

  // ---- Derived ----
  const durationMs = useMemo(() => frames.reduce((sum, f) => sum + f.durationMs, 0), [frames])

  // ---- External data ----
  const transitions = useMemo(() => getTransitions(), [])
  const bgmLibrary = useMemo(() => getBgmLibrary(), [])
  const [voices, setVoices] = useState<TtsVoice[]>([])

  useEffect(() => {
    setVoices(getAvailableVoices())
  }, [])

  // Sync frames when panels / images change
  useEffect(() => {
    setFrames(buildInitialFrames(panels, panelImages))
  }, [panels, panelImages])

  // Sync audio clips
  useEffect(() => {
    setAudioClips(buildAudioClips(panels, durationMs))
  }, [panels, durationMs])

  // ---- Playback simulation ----
  const playTimerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  useEffect(() => {
    if (isPlaying) {
      playTimerRef.current = setInterval(() => {
        setCurrentTimeMs((prev) => {
          const next = prev + 33 // ~30 fps
          if (next >= durationMs) {
            setIsPlaying(false)
            return 0
          }
          return next
        })
      }, 33)
    } else if (playTimerRef.current) {
      clearInterval(playTimerRef.current)
      playTimerRef.current = null
    }
    return () => {
      if (playTimerRef.current) clearInterval(playTimerRef.current)
    }
  }, [isPlaying, durationMs])

  // Determine which frame is at currentTimeMs
  const currentFrameIdx = useMemo(() => {
    for (let i = 0; i < frames.length; i++) {
      if (currentTimeMs < cumulativeDuration(frames, i + 1)) return i
    }
    return frames.length - 1
  }, [currentTimeMs, frames])

  // ---- Actions ----
  const handlePlay = useCallback(() => setIsPlaying((p) => !p), [])
  const handleStop = useCallback(() => {
    setIsPlaying(false)
    setCurrentTimeMs(0)
  }, [])
  const handlePrevFrame = useCallback(() => {
    const idx = currentFrameIdx
    if (idx <= 0) return
    setCurrentTimeMs(cumulativeDuration(frames, idx - 1))
  }, [currentFrameIdx, frames])
  const handleNextFrame = useCallback(() => {
    const idx = currentFrameIdx
    if (idx >= frames.length - 1) return
    setCurrentTimeMs(cumulativeDuration(frames, idx + 1))
  }, [currentFrameIdx, frames])
  const handleSeek = useCallback((ms: number) => setCurrentTimeMs(Math.max(0, ms)), [])

  // Zoom with wheel
  const handleWheel = useCallback((e: React.WheelEvent) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault()
      setZoom((z) => Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, z - e.deltaY * 0.5)))
    }
  }, [])

  // ---- Frame property updates ----
  const updateFrame = useCallback((idx: number, patch: Partial<TimelineFrame>) => {
    setFrames((prev) => {
      const next = [...prev]
      next[idx] = { ...next[idx], ...patch }
      return next
    })
  }, [])

  // ---- TTS generation ----
  const [isTtsRunning, setIsTtsRunning] = useState(false)

  const handleTtsGenerate = useCallback(async () => {
    if (audioClips.length === 0) return
    setIsTtsRunning(true)
    try {
      const dialogues = audioClips.map((c) => ({
        characterId: c.characterName,
        text: c.text,
        characterName: c.characterName
      }))
      const voiceMap = new Map<string, string>()
      for (const clip of audioClips) {
        if (clip.voiceId) voiceMap.set(clip.characterName, clip.voiceId)
      }
      const results = await batchSynthesize(dialogues, voiceMap)
      setAudioClips((prev) =>
        prev.map((clip) => {
          const result = results.get(clip.text)
          if (result) {
            return { ...clip, audioUrl: result.audioUrl, durationMs: result.durationMs }
          }
          return clip
        })
      )
    } catch (err) {
      logger.error('TTS generation failed', err as Error)
    } finally {
      setIsTtsRunning(false)
    }
  }, [audioClips])

  // ---- Subtitle generation ----
  const handleGenerateSubtitles = useCallback(() => {
    const dialogues = panels.flatMap((p) => p.dialogue.map((d) => ({ text: d.text, characterName: d.characterId })))
    const timed = autoTimeDialogues(dialogues, durationMs)
    const cues: SubtitleCue[] = timed.map((d, i) => ({
      index: i + 1,
      startTimeMs: d.startTimeMs,
      endTimeMs: d.endTimeMs,
      text: d.text,
      characterName: d.characterName
    }))
    setSubtitleCues(cues)
  }, [panels, durationMs])

  // ---- Export subtitles ----
  const handleExportSubtitle = useCallback(
    (format: 'srt' | 'vtt' | 'ass') => {
      if (subtitleCues.length === 0) return
      const content = generateSubtitles(
        subtitleCues.map((c) => ({
          text: c.text,
          characterName: c.characterName,
          startTimeMs: c.startTimeMs,
          endTimeMs: c.endTimeMs
        })),
        format
      )
      const blob = new Blob([content], { type: 'text/plain;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `subtitles.${format}`
      a.click()
      URL.revokeObjectURL(url)
    },
    [subtitleCues]
  )

  // ---- Selected frame data ----
  const selectedFrame = selectedFrameIndex !== null ? frames[selectedFrameIndex] : null

  // ---- Selected audio clip ----
  const [selectedClipId, setSelectedClipId] = useState<string | null>(null)
  const selectedClip = useMemo(
    () => audioClips.find((c) => c.id === selectedClipId) ?? null,
    [audioClips, selectedClipId]
  )

  // ---- Total tracks height for playhead ----
  const tracksHeight = TRACK_HEIGHT * 4

  return (
    <div className="flex h-full flex-col">
      {/* ===== Top: Preview + Controls ===== */}
      <div className="flex border-b">
        {/* Preview canvas */}
        <div className="flex flex-1 flex-col">
          <div className="flex flex-1 items-center justify-center bg-black p-2">
            <PreviewCanvas imageUrl={frames[currentFrameIdx]?.imageUrl ?? null} />
          </div>
          {/* Playback controls */}
          <div className="flex items-center gap-2 border-t bg-gray-50 px-4 py-2">
            <Tooltip content={t('comicDrama.timelineEditor.stop')}>
              <Button variant="ghost" size="sm" onClick={handleStop}>
                ⏹
              </Button>
            </Tooltip>
            <Tooltip content={t('comicDrama.timelineEditor.prevFrame')}>
              <Button variant="ghost" size="sm" onClick={handlePrevFrame}>
                ⏮
              </Button>
            </Tooltip>
            <Tooltip content={isPlaying ? t('comicDrama.timelineEditor.pause') : t('comicDrama.timelineEditor.play')}>
              <Button variant="default" size="sm" onClick={handlePlay}>
                {isPlaying ? '⏸' : '▶'}
              </Button>
            </Tooltip>
            <Tooltip content={t('comicDrama.timelineEditor.nextFrame')}>
              <Button variant="ghost" size="sm" onClick={handleNextFrame}>
                ⏭
              </Button>
            </Tooltip>

            {/* Timecode */}
            <span className="min-w-[90px] rounded bg-gray-900 px-2 py-0.5 font-mono text-green-400 text-xs">
              {formatTimecode(currentTimeMs)}
            </span>
            <span className="text-gray-400 text-xs">/ {formatTimecode(durationMs)}</span>

            <div className="flex-1" />

            {/* Volume */}
            <div className="flex items-center gap-1">
              <span className="text-gray-500 text-xs">🔊</span>
              <Slider
                min={0}
                max={100}
                value={[volume * 100]}
                onValueChange={([v]) => setVolume(v / 100)}
                className="w-20"
              />
            </div>
          </div>
        </div>

        {/* ===== Right toolbar ===== */}
        <div className="flex w-44 flex-col gap-2 border-l bg-gray-50 p-3">
          <h4 className="font-semibold text-gray-500 text-xs uppercase">{t('comicDrama.timelineEditor.tools')}</h4>

          <Button size="sm" disabled={isTtsRunning || audioClips.length === 0} onClick={handleTtsGenerate}>
            {isTtsRunning ? <Spinner className="mr-1 h-3 w-3" /> : null}
            {t('comicDrama.timelineEditor.ttsGenerate')}
          </Button>

          <Button size="sm" disabled={!selectedFrame}>
            {t('comicDrama.timelineEditor.img2vid')}
          </Button>

          <Button size="sm" variant="outline">
            {t('comicDrama.timelineEditor.renderVideo')}
          </Button>

          <div className="my-1 border-t" />

          <h4 className="font-semibold text-gray-500 text-xs uppercase">
            {t('comicDrama.timelineEditor.exportSubtitles')}
          </h4>
          <Button
            variant="ghost"
            size="sm"
            disabled={subtitleCues.length === 0}
            onClick={() => handleExportSubtitle('srt')}>
            SRT
          </Button>
          <Button
            variant="ghost"
            size="sm"
            disabled={subtitleCues.length === 0}
            onClick={() => handleExportSubtitle('vtt')}>
            VTT
          </Button>
          <Button
            variant="ghost"
            size="sm"
            disabled={subtitleCues.length === 0}
            onClick={() => handleExportSubtitle('ass')}>
            ASS
          </Button>

          <div className="my-1 border-t" />

          {/* Integrated component toggles */}
          <Button
            variant={showKeyframeEditor ? 'default' : 'ghost'}
            size="sm"
            onClick={() => setShowKeyframeEditor((v) => !v)}>
            {t('comicDrama.timelineEditor.keyframeEditor', '关键帧')}
          </Button>
          <Button
            variant={showFrameInterpolation ? 'default' : 'ghost'}
            size="sm"
            onClick={() => setShowFrameInterpolation((v) => !v)}>
            {t('comicDrama.timelineEditor.frameInterpolation', '补帧')}
          </Button>
          <Button variant={showVoiceCast ? 'default' : 'ghost'} size="sm" onClick={() => setShowVoiceCast((v) => !v)}>
            {t('comicDrama.timelineEditor.voiceCast', '配音')}
          </Button>
          <Button
            variant={showExportConfig ? 'default' : 'ghost'}
            size="sm"
            onClick={() => setShowExportConfig((v) => !v)}>
            {t('comicDrama.timelineEditor.exportConfig', '导出配置')}
          </Button>
        </div>
      </div>

      {/* ===== Middle: Timeline tracks ===== */}
      <div
        className="relative flex-1 overflow-auto bg-white"
        onWheel={handleWheel}
        onScroll={(e) => setScrollLeft(e.currentTarget.scrollLeft)}>
        {/* Time ruler */}
        <TimeRuler
          durationMs={durationMs}
          zoom={zoom}
          scrollLeft={scrollLeft}
          width={800}
          currentTimeMs={currentTimeMs}
          onSeek={handleSeek}
        />

        {/* Tracks */}
        <div className="relative" style={{ width: (durationMs / 1000) * zoom, minWidth: '100%' }}>
          <VideoTrack
            frames={frames}
            durationMs={durationMs}
            selectedIndex={selectedFrameIndex}
            onSelect={setSelectedFrameIndex}
          />
          <AudioTrack clips={audioClips} durationMs={durationMs} onClipClick={setSelectedClipId} />
          <BgmTrackView track={bgmTrack} durationMs={durationMs} />
          <SubtitleTrackView cues={subtitleCues} durationMs={durationMs} />
          <Playhead
            currentTimeMs={currentTimeMs}
            durationMs={durationMs}
            zoom={zoom}
            scrollLeft={scrollLeft}
            height={tracksHeight}
          />
        </div>
      </div>

      {/* ===== Bottom: Properties panel ===== */}
      <div className="flex gap-4 border-t bg-gray-50 px-4 py-3">
        {/* Frame properties */}
        <div className="flex flex-col gap-2" style={{ minWidth: 220 }}>
          <h4 className="font-semibold text-gray-500 text-xs uppercase">
            {t('comicDrama.timelineEditor.frameProperties')}
          </h4>
          {selectedFrame ? (
            <>
              <div className="flex items-center gap-2">
                <span className="text-gray-600 text-xs">{t('comicDrama.timelineEditor.duration')}:</span>
                <Input
                  type="number"
                  min={100}
                  max={60000}
                  value={selectedFrame.durationMs}
                  onChange={(e) =>
                    updateFrame(selectedFrameIndex!, {
                      durationMs: Math.max(100, parseInt(e.target.value) || 100)
                    })
                  }
                  className="h-7 w-24 text-xs"
                />
                <span className="text-gray-400 text-xs">ms</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-gray-600 text-xs">{t('comicDrama.timelineEditor.transition')}:</span>
                <Select
                  value={selectedFrame.transitionId ?? 'none'}
                  onValueChange={(v) => updateFrame(selectedFrameIndex!, { transitionId: v === 'none' ? null : v })}>
                  <SelectTrigger className="h-7 w-32 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">{t('comicDrama.timelineEditor.noTransition')}</SelectItem>
                    {transitions.map((tr) => (
                      <SelectItem key={tr.id} value={tr.id}>
                        {tr.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-gray-600 text-xs">img2vid:</span>
                <Switch
                  checked={selectedFrame.enableImg2Vid}
                  onCheckedChange={(v) => updateFrame(selectedFrameIndex!, { enableImg2Vid: v })}
                />
              </div>
            </>
          ) : (
            <p className="text-gray-400 text-xs">{t('comicDrama.timelineEditor.selectFrame')}</p>
          )}
        </div>

        {/* Audio clip properties */}
        <div className="flex flex-col gap-2" style={{ minWidth: 220 }}>
          <h4 className="font-semibold text-gray-500 text-xs uppercase">
            {t('comicDrama.timelineEditor.audioProperties')}
          </h4>
          {selectedClip ? (
            <>
              <div className="flex items-center gap-2">
                <span className="text-gray-600 text-xs">{t('comicDrama.timelineEditor.volume')}:</span>
                <Slider
                  min={0}
                  max={100}
                  value={[selectedClip.volume * 100]}
                  onValueChange={([v]) =>
                    setAudioClips((prev) => prev.map((c) => (c.id === selectedClip.id ? { ...c, volume: v / 100 } : c)))
                  }
                  className="w-24"
                />
                <span className="text-gray-400 text-xs">{Math.round(selectedClip.volume * 100)}%</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-gray-600 text-xs">{t('comicDrama.timelineEditor.voice')}:</span>
                <Select
                  value={selectedClip.voiceId ?? 'default'}
                  onValueChange={(v) =>
                    setAudioClips((prev) =>
                      prev.map((c) => (c.id === selectedClip.id ? { ...c, voiceId: v === 'default' ? null : v } : c))
                    )
                  }>
                  <SelectTrigger className="h-7 w-32 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="default">{t('comicDrama.timelineEditor.defaultVoice')}</SelectItem>
                    {voices.map((voice) => (
                      <SelectItem key={voice.id} value={voice.id}>
                        {voice.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </>
          ) : (
            <p className="text-gray-400 text-xs">{t('comicDrama.timelineEditor.selectAudio')}</p>
          )}
        </div>

        {/* BGM selection */}
        <div className="flex flex-col gap-2" style={{ minWidth: 180 }}>
          <h4 className="font-semibold text-gray-500 text-xs uppercase">{t('comicDrama.timelineEditor.bgm')}</h4>
          <Select
            value={bgmTrack?.id ?? 'none'}
            onValueChange={(v) => {
              if (v === 'none') {
                setBgmTrack(null)
              } else {
                const found = bgmLibrary.find((b) => b.id === v)
                if (found) setBgmTrack(found)
              }
            }}>
            <SelectTrigger className="h-7 w-40 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">{t('comicDrama.timelineEditor.noBgm')}</SelectItem>
              {bgmLibrary.map((bgm) => (
                <SelectItem key={bgm.id} value={bgm.id}>
                  {bgm.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Subtitle controls */}
        <div className="flex flex-col gap-2" style={{ minWidth: 180 }}>
          <h4 className="font-semibold text-gray-500 text-xs uppercase">{t('comicDrama.timelineEditor.subtitles')}</h4>
          <Button size="sm" variant="outline" onClick={handleGenerateSubtitles}>
            {t('comicDrama.timelineEditor.generateSubtitles')}
          </Button>
          {subtitleCues.length > 0 && (
            <Badge variant="secondary" className="w-fit text-xs">
              {subtitleCues.length} {t('comicDrama.timelineEditor.cues')}
            </Badge>
          )}
        </div>

        {/* Zoom controls */}
        <div className="ml-auto flex flex-col items-end gap-2">
          <h4 className="font-semibold text-gray-500 text-xs uppercase">{t('comicDrama.timelineEditor.zoom')}</h4>
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="sm" onClick={() => setZoom((z) => Math.max(MIN_ZOOM, z - 20))}>
              −
            </Button>
            <span className="w-12 text-center text-gray-500 text-xs">{Math.round(zoom)}px/s</span>
            <Button variant="ghost" size="sm" onClick={() => setZoom((z) => Math.min(MAX_ZOOM, z + 20))}>
              +
            </Button>
          </div>
        </div>
      </div>

      {/* ===== Expandable panels for integrated components ===== */}
      {(showKeyframeEditor || showFrameInterpolation || showVoiceCast || showExportConfig) && (
        <div className="flex max-h-[400px] gap-4 overflow-auto border-t bg-gray-50 px-4 py-3">
          {showKeyframeEditor && (
            <div className="min-w-[280px] flex-1">
              <KeyframeEditor />
            </div>
          )}
          {showFrameInterpolation && (
            <div className="min-w-[280px] flex-1">
              <FrameInterpolationPanel />
            </div>
          )}
          {showVoiceCast && (
            <div className="min-w-[280px] flex-1">
              <VoiceCastPanel />
            </div>
          )}
          {showExportConfig && (
            <div className="min-w-[280px] flex-1">
              <ExportConfigPanel />
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default TimelineEditor
