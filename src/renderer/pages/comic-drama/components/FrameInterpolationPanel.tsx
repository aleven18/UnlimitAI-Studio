import {
  Button,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Slider,
  Switch,
  Tooltip
} from '@cherrystudio/ui'
import { Layers, Play, Settings, Zap } from 'lucide-react'
import type { FC } from 'react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

// Interpolation methods
const INTERP_METHODS = ['linear', 'easing', 'crossfade', 'morph'] as const

// Easing curve definitions
const EASING_CURVES = [
  { key: 'linear', label: '线性' },
  { key: 'ease-in', label: '缓入' },
  { key: 'ease-out', label: '缓出' },
  { key: 'ease-in-out', label: '缓入缓出' },
  { key: 'bounce', label: '弹跳' },
  { key: 'elastic', label: '弹性' },
  { key: 'back-in', label: '回退入' },
  { key: 'back-out', label: '回退出' },
  { key: 'spring', label: '弹簧' },
  { key: 'expo-in', label: '指数入' },
  { key: 'circ-out', label: '圆弧出' },
  { key: 'steps-4', label: '阶梯4步' }
]

// Easing function implementations for preview animation
const easingFunctions: Record<string, (t: number) => number> = {
  linear: (t) => t,
  'ease-in': (t) => t * t,
  'ease-out': (t) => t * (2 - t),
  'ease-in-out': (t) => (t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t),
  bounce: (t) => {
    if (t < 1 / 2.75) return 7.5625 * t * t
    if (t < 2 / 2.75) return 7.5625 * (t -= 1.5 / 2.75) * t + 0.75
    if (t < 2.5 / 2.75) return 7.5625 * (t -= 2.25 / 2.75) * t + 0.9375
    return 7.5625 * (t -= 2.625 / 2.75) * t + 0.984375
  },
  elastic: (t) =>
    t === 0 ? 0 : t === 1 ? 1 : Math.pow(2, -10 * t) * Math.sin(((t - 0.075) * (2 * Math.PI)) / 0.3) + 1,
  'back-in': (t) => {
    const s = 1.70158
    return t * t * ((s + 1) * t - s)
  },
  'back-out': (t) => {
    const s = 1.70158
    return (t -= 1) * t * ((s + 1) * t + s) + 1
  },
  spring: (t) => 1 - Math.cos(t * 4.5 * Math.PI) * Math.exp(-t * 6),
  'expo-in': (t) => (t === 0 ? 0 : Math.pow(2, 10 * (t - 1))),
  'circ-out': (t) => Math.sqrt(1 - (t - 1) * (t - 1)),
  'steps-4': (t) => Math.floor(t * 4) / 4
}

interface FrameInterpolationState {
  interpFrames: number
  method: string
  easingCurve: string
  motionBlurEnabled: boolean
  motionBlurDirection: number
  motionBlurStrength: number
  depthSimulation: boolean
  isRendering: boolean
  renderProgress: number
}

interface FrameInterpolationPanelProps {
  value?: Partial<FrameInterpolationState>
  onChange?: (state: FrameInterpolationState) => void
  onApplyAll?: () => void
  onApplySelected?: () => void
}

const DEFAULT_STATE: FrameInterpolationState = {
  interpFrames: 2,
  method: 'easing',
  easingCurve: 'ease-in-out',
  motionBlurEnabled: false,
  motionBlurDirection: 0,
  motionBlurStrength: 30,
  depthSimulation: false,
  isRendering: false,
  renderProgress: 0
}

const FrameInterpolationPanel: FC<FrameInterpolationPanelProps> = ({
  value,
  onChange,
  onApplyAll,
  onApplySelected
}) => {
  const { t } = useTranslation()
  const [state, setState] = useState<FrameInterpolationState>({ ...DEFAULT_STATE, ...value })
  const curveCanvasRefs = useRef<Map<string, HTMLCanvasElement>>(new Map())
  const animFrameRef = useRef<number>(0)
  const previewDotRef = useRef<HTMLDivElement>(null)

  const update = useCallback(
    (patch: Partial<FrameInterpolationState>) => {
      const next = { ...state, ...patch }
      setState(next)
      onChange?.(next)
    },
    [state, onChange]
  )

  // Draw easing curve previews
  useEffect(() => {
    curveCanvasRefs.current.forEach((canvas, key) => {
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      const w = canvas.width,
        h = canvas.height
      const fn = easingFunctions[key]
      if (!fn) return

      ctx.clearRect(0, 0, w, h)

      // Grid
      ctx.strokeStyle = '#E5E7EB'
      ctx.lineWidth = 0.5
      ctx.beginPath()
      ctx.moveTo(0, h)
      ctx.lineTo(w, 0)
      ctx.stroke()

      // Curve
      ctx.strokeStyle = '#3B82F6'
      ctx.lineWidth = 1.5
      ctx.beginPath()
      for (let i = 0; i <= 40; i++) {
        const t = i / 40
        const x = t * w
        const y = h - fn(t) * h
        if (i === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
      ctx.stroke()
    })
  }, [])

  // Animate preview dot
  useEffect(() => {
    const fn = easingFunctions[state.easingCurve]
    if (!fn || !previewDotRef.current) return

    const duration = 1500
    let startTs: number | null = null
    const dot = previewDotRef.current

    const tick = (ts: number) => {
      if (!startTs) startTs = ts
      const elapsed = (ts - startTs) % (duration * 2)
      const progress = elapsed < duration ? elapsed / duration : 2 - elapsed / duration
      const val = fn(progress)
      dot.style.transform = `translateX(${val * 60}px)`
      animFrameRef.current = requestAnimationFrame(tick)
    }
    animFrameRef.current = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(animFrameRef.current)
  }, [state.easingCurve])

  // Performance estimates
  const estimatedRenderTime = `${(state.interpFrames * 2.3).toFixed(1)} min`
  const outputFrames = state.interpFrames * 12 + 12 // mock: 12 base frames
  const memoryEstimate = `${state.interpFrames * 128 + 512} MB`

  return (
    <div className="flex h-full flex-col overflow-y-auto">
      {/* Header */}
      <div className="flex items-center gap-2 border-b px-4 py-2">
        <Layers className="h-4 w-4 text-blue-500" />
        <span className="font-semibold text-gray-700 text-xs">{t('comicDrama.frameInterp.title', '补帧控制')}</span>
      </div>

      {/* Interpolation settings */}
      <div className="space-y-3 px-4 py-3">
        <h4 className="font-medium text-gray-700 text-xs">
          <Settings className="mr-1 inline h-3.5 w-3.5" />
          {t('comicDrama.frameInterp.interpolation', '插值设置')}
        </h4>

        {/* Frame count */}
        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <label className="text-[10px] text-gray-500">{t('comicDrama.frameInterp.frameCount', '插值帧数')}</label>
            <Input
              type="number"
              className="h-6 w-14 text-[10px]"
              value={state.interpFrames}
              min={1}
              max={8}
              onChange={(e) => update({ interpFrames: Number(e.target.value) })}
            />
          </div>
          <Slider
            value={[state.interpFrames]}
            onValueChange={([v]) => update({ interpFrames: v })}
            min={1}
            max={8}
            step={1}
          />
        </div>

        {/* Method */}
        <div className="space-y-1">
          <label className="text-[10px] text-gray-500">{t('comicDrama.frameInterp.method', '插值方法')}</label>
          <Select value={state.method} onValueChange={(v) => update({ method: v })}>
            <SelectTrigger className="h-7 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {INTERP_METHODS.map((m) => (
                <SelectItem key={m} value={m}>
                  {t(`comicDrama.frameInterp.method_${m}`, m)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Easing curve */}
        <div className="space-y-1.5">
          <label className="text-[10px] text-gray-500">{t('comicDrama.frameInterp.easingCurve', '缓动曲线')}</label>
          {/* Preview animation */}
          <div className="flex h-6 items-center rounded bg-gray-100 px-2">
            <div className="h-3 w-3 rounded-full bg-blue-500" ref={previewDotRef} />
          </div>
          {/* Curve grid */}
          <div className="grid grid-cols-4 gap-1">
            {EASING_CURVES.map((curve) => (
              <button
                key={curve.key}
                className={`flex flex-col items-center rounded border p-1 transition-all ${
                  state.easingCurve === curve.key
                    ? 'border-blue-500 bg-blue-50'
                    : 'border-gray-200 hover:border-blue-300'
                }`}
                onClick={() => update({ easingCurve: curve.key })}>
                <canvas
                  ref={(el) => {
                    if (el) curveCanvasRefs.current.set(curve.key, el)
                  }}
                  width={36}
                  height={36}
                  className="rounded bg-white"
                />
                <span className="mt-0.5 text-[8px] text-gray-500">{curve.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Motion blur */}
      <div className="space-y-2 border-t px-4 py-3">
        <div className="flex items-center justify-between">
          <h4 className="font-medium text-gray-700 text-xs">
            <Zap className="mr-1 inline h-3.5 w-3.5" />
            {t('comicDrama.frameInterp.motionBlur', '运动模糊')}
          </h4>
          <Switch checked={state.motionBlurEnabled} onCheckedChange={(v) => update({ motionBlurEnabled: v })} />
        </div>
        {state.motionBlurEnabled && (
          <>
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label className="text-[10px] text-gray-500">{t('comicDrama.frameInterp.blurDirection', '方向')}</label>
                <Input
                  type="number"
                  className="h-5 w-12 text-[10px]"
                  value={state.motionBlurDirection}
                  min={0}
                  max={360}
                  onChange={(e) => update({ motionBlurDirection: Number(e.target.value) })}
                />
              </div>
              <Slider
                value={[state.motionBlurDirection]}
                onValueChange={([v]) => update({ motionBlurDirection: v })}
                min={0}
                max={360}
                step={1}
              />
            </div>
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label className="text-[10px] text-gray-500">{t('comicDrama.frameInterp.blurStrength', '强度')}</label>
                <Input
                  type="number"
                  className="h-5 w-12 text-[10px]"
                  value={state.motionBlurStrength}
                  min={0}
                  max={100}
                  onChange={(e) => update({ motionBlurStrength: Number(e.target.value) })}
                />
              </div>
              <Slider
                value={[state.motionBlurStrength]}
                onValueChange={([v]) => update({ motionBlurStrength: v })}
                min={0}
                max={100}
                step={1}
              />
            </div>
            <div className="flex items-center justify-between">
              <label className="text-[10px] text-gray-500">
                {t('comicDrama.frameInterp.depthSimulation', '景深模拟')}
              </label>
              <Switch checked={state.depthSimulation} onCheckedChange={(v) => update({ depthSimulation: v })} />
            </div>
          </>
        )}
      </div>

      {/* Performance estimates */}
      <div className="space-y-2 border-t px-4 py-3">
        <h4 className="font-medium text-gray-700 text-xs">{t('comicDrama.frameInterp.performance', '性能预估')}</h4>
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded bg-gray-50 p-2 text-center">
            <div className="font-bold text-blue-600 text-sm">{estimatedRenderTime}</div>
            <div className="text-[9px] text-gray-400">{t('comicDrama.frameInterp.renderTime', '预计渲染')}</div>
          </div>
          <div className="rounded bg-gray-50 p-2 text-center">
            <div className="font-bold text-green-600 text-sm">{outputFrames}</div>
            <div className="text-[9px] text-gray-400">{t('comicDrama.frameInterp.outputFrames', '输出帧数')}</div>
          </div>
          <div className="rounded bg-gray-50 p-2 text-center">
            <div className="font-bold text-purple-600 text-sm">{memoryEstimate}</div>
            <div className="text-[9px] text-gray-400">{t('comicDrama.frameInterp.memoryUsage', '内存预估')}</div>
          </div>
        </div>
        {/* Progress bar when rendering */}
        {state.isRendering && (
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[10px]">
              <span className="text-gray-500">{t('comicDrama.frameInterp.rendering', '渲染中...')}</span>
              <span className="text-blue-600">{state.renderProgress}%</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-gray-200">
              <div
                className="h-full rounded-full bg-blue-500 transition-all"
                style={{ width: `${state.renderProgress}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Batch apply */}
      <div className="space-y-2 border-t px-4 py-3">
        <div className="flex gap-2">
          <Button variant="default" size="sm" className="h-7 flex-1 text-[10px]" onClick={onApplyAll}>
            {t('comicDrama.frameInterp.applyAll', '应用到全部转场')}
          </Button>
          <Button variant="outline" size="sm" className="h-7 flex-1 text-[10px]" onClick={onApplySelected}>
            {t('comicDrama.frameInterp.applySelected', '仅应用到选中转场')}
          </Button>
        </div>
      </div>
    </div>
  )
}

export default FrameInterpolationPanel
export type { FrameInterpolationPanelProps, FrameInterpolationState }
