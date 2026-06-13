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
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Tooltip
} from '@cherrystudio/ui'
import { BookmarkPlus, GripVertical, Save, Sparkles, Wand2 } from 'lucide-react'
import type { FC } from 'react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

// Effect categories
const EFFECT_CATEGORIES = ['speed', 'impact', 'emotion', 'atmosphere', 'text'] as const

// Effect items per category
const EFFECTS: Record<
  string,
  { id: string; name: string; drawFn: (ctx: CanvasRenderingContext2D, w: number, h: number) => void }[]
> = {
  speed: [
    { id: 'speed-lines-h', name: '水平速度线', drawFn: drawSpeedLinesH },
    { id: 'speed-lines-v', name: '垂直速度线', drawFn: drawSpeedLinesV },
    { id: 'speed-radial', name: '放射速度线', drawFn: drawRadialSpeed },
    { id: 'speed-curve', name: '弧形速度线', drawFn: drawCurveSpeed }
  ],
  impact: [
    { id: 'impact-burst', name: '冲击爆发', drawFn: drawImpactBurst },
    { id: 'impact-ring', name: '冲击波环', drawFn: drawImpactRing },
    { id: 'impact-flash', name: '闪光冲击', drawFn: drawFlash },
    { id: 'impact-crack', name: '裂纹', drawFn: drawCrack }
  ],
  emotion: [
    { id: 'emotion-sweat', name: '汗滴', drawFn: drawSweat },
    { id: 'emotion-anger', name: '怒气符号', drawFn: drawAnger },
    { id: 'emotion-surprise', name: '惊讶线', drawFn: drawSurprise },
    { id: 'emotion-blush', name: '脸红', drawFn: drawBlush }
  ],
  atmosphere: [
    { id: 'atmo-rain', name: '雨', drawFn: drawRain },
    { id: 'atmo-snow', name: '雪', drawFn: drawSnow },
    { id: 'atmo-sparkle', name: '闪烁', drawFn: drawSparkle },
    { id: 'atmo-smoke', name: '烟雾', drawFn: drawSmoke }
  ],
  text: [
    { id: 'text-don', name: 'ドン（砰）', drawFn: drawDon },
    { id: 'text-gogo', name: 'ゴゴゴ（嗡嗡）', drawFn: drawGogo },
    { id: 'text-doki', name: 'ドキドキ（心跳）', drawFn: drawDoki },
    { id: 'text-zawa', name: 'ザワザワ（骚动）', drawFn: drawZawa }
  ]
}

// Preset effect combos grouped by scene
const PRESET_COMBOS = [
  {
    group: '战斗',
    items: [
      { name: '爆发斩击', effects: ['impact-burst', 'speed-radial'] },
      { name: '连续拳击', effects: ['speed-lines-h', 'impact-ring'] }
    ]
  },
  {
    group: '恋爱',
    items: [
      { name: '心动时刻', effects: ['emotion-blush', 'text-doki'] },
      { name: '告白场景', effects: ['atmo-sparkle', 'emotion-surprise'] }
    ]
  },
  {
    group: '悬疑',
    items: [
      { name: '紧张氛围', effects: ['atmo-smoke', 'text-zawa'] },
      { name: '突然发现', effects: ['impact-flash', 'emotion-surprise'] }
    ]
  },
  {
    group: '搞笑',
    items: [
      { name: '尴尬冷汗', effects: ['emotion-sweat', 'atmo-rain'] },
      { name: '暴怒吐槽', effects: ['emotion-anger', 'impact-burst'] }
    ]
  },
  {
    group: '悲伤',
    items: [
      { name: '泪雨倾盆', effects: ['atmo-rain', 'emotion-sweat'] },
      { name: '孤寂', effects: ['atmo-snow', 'atmo-smoke'] }
    ]
  },
  {
    group: '热血',
    items: [
      { name: '热血冲刺', effects: ['speed-radial', 'text-don'] },
      { name: '气势爆发', effects: ['impact-burst', 'speed-lines-v', 'text-gogo'] }
    ]
  }
]

// Drawing helper functions
function drawSpeedLinesH(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.strokeStyle = '#333'
  ctx.lineWidth = 1
  for (let i = 0; i < 15; i++) {
    const y = (h / 16) * (i + 1)
    const len = 20 + Math.random() * (w - 40)
    ctx.beginPath()
    ctx.moveTo(w - len, y)
    ctx.lineTo(w - 4, y)
    ctx.stroke()
  }
}
function drawSpeedLinesV(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.strokeStyle = '#333'
  ctx.lineWidth = 1
  for (let i = 0; i < 12; i++) {
    const x = (w / 13) * (i + 1)
    const len = 15 + Math.random() * (h - 30)
    ctx.beginPath()
    ctx.moveTo(x, h - len)
    ctx.lineTo(x, h - 4)
    ctx.stroke()
  }
}
function drawRadialSpeed(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const cx = w / 2,
    cy = h / 2
  ctx.strokeStyle = '#333'
  for (let i = 0; i < 20; i++) {
    const angle = (Math.PI * 2 * i) / 20
    ctx.beginPath()
    ctx.moveTo(cx + Math.cos(angle) * 12, cy + Math.sin(angle) * 12)
    ctx.lineTo(cx + Math.cos(angle) * (w / 2 - 4), cy + Math.sin(angle) * (h / 2 - 4))
    ctx.stroke()
  }
}
function drawCurveSpeed(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.strokeStyle = '#333'
  ctx.lineWidth = 1.5
  for (let i = 0; i < 5; i++) {
    const y = 10 + i * (h / 6)
    ctx.beginPath()
    ctx.moveTo(4, y)
    ctx.quadraticCurveTo(w / 2, y + 15 * (i % 2 === 0 ? 1 : -1), w - 4, y)
    ctx.stroke()
  }
}
function drawImpactBurst(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const cx = w / 2,
    cy = h / 2
  ctx.fillStyle = '#FFD700'
  for (let i = 0; i < 8; i++) {
    const angle = (Math.PI * 2 * i) / 8
    ctx.beginPath()
    ctx.moveTo(cx, cy)
    const r1 = 16,
      r2 = w / 2 - 4
    const a1 = angle - 0.2,
      a2 = angle + 0.2
    ctx.lineTo(cx + Math.cos(a1) * r1, cy + Math.sin(a1) * r1)
    ctx.lineTo(cx + Math.cos(angle) * r2, cy + Math.sin(angle) * r2)
    ctx.lineTo(cx + Math.cos(a2) * r1, cy + Math.sin(a2) * r1)
    ctx.fill()
  }
}
function drawImpactRing(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const cx = w / 2,
    cy = h / 2
  ctx.strokeStyle = '#333'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.arc(cx, cy, w / 3, 0, Math.PI * 2)
  ctx.stroke()
  ctx.strokeStyle = '#666'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.arc(cx, cy, w / 4, 0, Math.PI * 2)
  ctx.stroke()
}
function drawFlash(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const cx = w / 2,
    cy = h / 2
  ctx.fillStyle = '#FFF700'
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI * 2 * i) / 6 + Math.PI / 6
    ctx.beginPath()
    ctx.moveTo(cx + Math.cos(angle - 0.3) * 20, cy + Math.sin(angle - 0.3) * 20)
    ctx.lineTo(cx + Math.cos(angle) * (w / 2 - 2), cy + Math.sin(angle) * (h / 2 - 2))
    ctx.lineTo(cx + Math.cos(angle + 0.3) * 20, cy + Math.sin(angle + 0.3) * 20)
    ctx.fill()
  }
}
function drawCrack(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.strokeStyle = '#333'
  ctx.lineWidth = 1.5
  const branches = [[w / 2, h / 2]]
  for (let i = 0; i < 6; i++) {
    const [sx, sy] = branches[i % branches.length]
    const ex = sx + (Math.random() - 0.5) * 30
    const ey = sy + (Math.random() - 0.5) * 30
    ctx.beginPath()
    ctx.moveTo(sx, sy)
    ctx.lineTo(ex, ey)
    ctx.stroke()
    if (i < 3) branches.push([ex, ey])
  }
}
function drawSweat(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.fillStyle = '#87CEEB'
  const drops = [
    [w * 0.3, h * 0.3],
    [w * 0.5, h * 0.25],
    [w * 0.7, h * 0.35]
  ]
  drops.forEach(([x, y]) => {
    ctx.beginPath()
    ctx.moveTo(x, y - 6)
    ctx.quadraticCurveTo(x + 5, y, x, y + 8)
    ctx.quadraticCurveTo(x - 5, y, x, y - 6)
    ctx.fill()
  })
}
function drawAnger(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.fillStyle = '#FF4444'
  const cx = w / 2,
    cy = h / 2
  // Cross mark
  ctx.fillRect(cx - 10, cy - 2, 20, 4)
  ctx.fillRect(cx - 2, cy - 10, 4, 20)
  // Vein
  ctx.strokeStyle = '#FF4444'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(cx + 15, cy - 10)
  ctx.lineTo(cx + 25, cy - 5)
  ctx.lineTo(cx + 20, cy + 5)
  ctx.stroke()
}
function drawSurprise(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.strokeStyle = '#333'
  ctx.lineWidth = 1
  for (let i = 0; i < 10; i++) {
    const angle = (Math.PI * 2 * i) / 10
    const inner = 14,
      outer = 28
    ctx.beginPath()
    ctx.moveTo(w / 2 + Math.cos(angle) * inner, h / 2 + Math.sin(angle) * inner)
    ctx.lineTo(w / 2 + Math.cos(angle) * outer, h / 2 + Math.sin(angle) * outer)
    ctx.stroke()
  }
}
function drawBlush(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.fillStyle = 'rgba(255, 150, 150, 0.5)'
  ctx.beginPath()
  ctx.ellipse(w * 0.3, h * 0.5, 12, 8, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.beginPath()
  ctx.ellipse(w * 0.7, h * 0.5, 12, 8, 0, 0, Math.PI * 2)
  ctx.fill()
}
function drawRain(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.strokeStyle = '#6CA6CD'
  ctx.lineWidth = 1
  for (let i = 0; i < 12; i++) {
    const x = 5 + Math.random() * (w - 10),
      y = 5 + Math.random() * (h - 15)
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x - 3, y + 12)
    ctx.stroke()
  }
}
function drawSnow(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.fillStyle = '#E0E0E0'
  for (let i = 0; i < 15; i++) {
    const x = Math.random() * w,
      y = Math.random() * h,
      r = 1.5 + Math.random() * 2.5
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  }
}
function drawSparkle(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.fillStyle = '#FFD700'
  const points = [
    [w * 0.25, h * 0.3],
    [w * 0.6, h * 0.2],
    [w * 0.4, h * 0.7],
    [w * 0.75, h * 0.6]
  ]
  points.forEach(([x, y]) => {
    ctx.beginPath()
    for (let i = 0; i < 4; i++) {
      const angle = (Math.PI / 2) * i
      ctx.moveTo(x, y)
      ctx.lineTo(x + Math.cos(angle) * 8, y + Math.sin(angle) * 8)
    }
    ctx.fill()
  })
}
function drawSmoke(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.fillStyle = 'rgba(150, 150, 150, 0.3)'
  for (let i = 0; i < 5; i++) {
    const x = w * 0.3 + Math.random() * w * 0.4,
      y = h * 0.4 + Math.random() * h * 0.3
    ctx.beginPath()
    ctx.arc(x, y, 8 + Math.random() * 10, 0, Math.PI * 2)
    ctx.fill()
  }
}
function drawDon(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.font = 'bold 22px serif'
  ctx.fillStyle = '#333'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('ドン', w / 2, h / 2)
}
function drawGogo(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.font = 'bold 14px serif'
  ctx.fillStyle = '#333'
  ctx.textAlign = 'center'
  ctx.fillText('ゴ', w / 2, h * 0.3)
  ctx.fillText('ゴ', w / 2, h * 0.55)
  ctx.fillText('ゴ', w / 2, h * 0.8)
}
function drawDoki(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.font = 'bold 11px serif'
  ctx.fillStyle = '#FF69B4'
  ctx.textAlign = 'center'
  ctx.fillText('ドキ', w / 2, h * 0.35)
  ctx.fillText('ドキ', w / 2, h * 0.65)
}
function drawZawa(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.font = '10px serif'
  ctx.fillStyle = '#666'
  ctx.textAlign = 'center'
  ctx.fillText('ザワ', w * 0.3, h * 0.3)
  ctx.fillText('ザワ', w * 0.7, h * 0.5)
  ctx.fillText('ザワ', w * 0.4, h * 0.75)
}

interface EffectParams {
  intensity: number
  angle: number
  scale: number
  color: string
  opacity: number
  animated: boolean
}

interface EffectsLibraryProps {
  onApplyEffect?: (effectId: string, params: EffectParams) => void
}

const EffectsLibrary: FC<EffectsLibraryProps> = ({ onApplyEffect }) => {
  const { t } = useTranslation()
  const [activeCategory, setActiveCategory] = useState<string>('speed')
  const [selectedEffect, setSelectedEffect] = useState<string | null>(null)
  const [params, setParams] = useState<EffectParams>({
    intensity: 70,
    angle: 0,
    scale: 1.0,
    color: '#333333',
    opacity: 100,
    animated: false
  })
  const canvasRefs = useRef<Map<string, HTMLCanvasElement>>(new Map())

  const currentEffects = EFFECTS[activeCategory] || []

  // Draw thumbnails on mount and category change
  useEffect(() => {
    canvasRefs.current.forEach((canvas, effectId) => {
      const effect = currentEffects.find((e) => e.id === effectId)
      if (!effect || !canvas) return
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      effect.drawFn(ctx, canvas.width, canvas.height)
    })
  }, [activeCategory, currentEffects])

  const updateParam = useCallback(<K extends keyof EffectParams>(key: K, value: EffectParams[K]) => {
    setParams((prev) => ({ ...prev, [key]: value }))
  }, [])

  return (
    <div className="flex h-full flex-col">
      {/* Category tabs */}
      <Tabs
        value={activeCategory}
        onValueChange={(v) => {
          setActiveCategory(v)
          setSelectedEffect(null)
          canvasRefs.current.clear()
        }}>
        <TabsList className="mx-3 mt-2 w-auto flex-wrap">
          {EFFECT_CATEGORIES.map((cat) => (
            <TabsTrigger key={cat} value={cat} className="text-[10px]">
              {t(`comicDrama.effectsLibrary.category_${cat}`, cat)}
            </TabsTrigger>
          ))}
        </TabsList>

        {EFFECT_CATEGORIES.map((cat) => (
          <TabsContent key={cat} value={cat} className="mt-0 flex-1 overflow-hidden">
            <div className="flex h-full flex-col">
              {/* Effect grid */}
              <div className="grid grid-cols-2 gap-2 overflow-y-auto px-3 py-2">
                {(EFFECTS[cat] ?? []).length === 0 ? (
                  <div className="col-span-2 py-8 text-center text-muted-foreground text-sm">
                    {t('comicDrama.effectsLibrary.noEffects', '暂无特效')}
                  </div>
                ) : (
                  (EFFECTS[cat] ?? []).map((effect) => (
                    <button
                      key={effect.id}
                      className={`flex flex-col items-center rounded-lg border p-2 transition-all hover:border-blue-300 ${
                        selectedEffect === effect.id ? 'border-blue-500 bg-blue-50 shadow-sm' : 'border-gray-200'
                      }`}
                      onClick={() => setSelectedEffect(effect.id)}
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData('text/effect-id', effect.id)
                      }}>
                      <canvas
                        ref={(el) => {
                          if (el) {
                            canvasRefs.current.set(effect.id, el)
                            const ctx = el.getContext('2d')
                            if (ctx) {
                              ctx.clearRect(0, 0, el.width, el.height)
                              effect.drawFn(ctx, el.width, el.height)
                            }
                          }
                        }}
                        width={64}
                        height={64}
                        className="rounded bg-white"
                      />
                      <span className="mt-1 text-[10px] text-gray-600">{effect.name}</span>
                      <GripVertical className="h-3 w-3 text-gray-300" />
                    </button>
                  ))
                )}
              </div>
            </div>
          </TabsContent>
        ))}
      </Tabs>

      {/* Parameter panel (shown when effect selected) */}
      {selectedEffect && (
        <div className="space-y-2 border-t bg-gray-50 px-3 py-2">
          <div className="flex items-center justify-between">
            <span className="font-medium text-gray-700 text-xs">
              {t('comicDrama.effectsLibrary.parameters', '参数调整')}
            </span>
            <Button
              variant="default"
              size="sm"
              className="h-6 text-[10px]"
              onClick={() => onApplyEffect?.(selectedEffect, params)}>
              <Wand2 className="mr-1 h-3 w-3" />
              {t('comicDrama.effectsLibrary.apply', '应用')}
            </Button>
          </div>

          {/* Intensity */}
          <div className="space-y-0.5">
            <div className="flex items-center justify-between">
              <label className="text-[10px] text-gray-500">{t('comicDrama.effectsLibrary.intensity', '强度')}</label>
              <Input
                type="number"
                className="h-5 w-12 text-[10px]"
                value={params.intensity}
                min={0}
                max={100}
                onChange={(e) => updateParam('intensity', Number(e.target.value))}
              />
            </div>
            <Slider
              value={[params.intensity]}
              onValueChange={([v]) => updateParam('intensity', v)}
              min={0}
              max={100}
              step={1}
            />
          </div>

          {/* Angle */}
          <div className="space-y-0.5">
            <div className="flex items-center justify-between">
              <label className="text-[10px] text-gray-500">{t('comicDrama.effectsLibrary.angle', '角度')}</label>
              <Input
                type="number"
                className="h-5 w-12 text-[10px]"
                value={params.angle}
                min={0}
                max={360}
                onChange={(e) => updateParam('angle', Number(e.target.value))}
              />
            </div>
            <Slider
              value={[params.angle]}
              onValueChange={([v]) => updateParam('angle', v)}
              min={0}
              max={360}
              step={1}
            />
          </div>

          {/* Scale */}
          <div className="space-y-0.5">
            <div className="flex items-center justify-between">
              <label className="text-[10px] text-gray-500">{t('comicDrama.effectsLibrary.scale', '缩放')}</label>
              <Input
                type="number"
                className="h-5 w-12 text-[10px]"
                value={params.scale}
                min={0.5}
                max={3}
                step={0.1}
                onChange={(e) => updateParam('scale', Number(e.target.value))}
              />
            </div>
            <Slider
              value={[params.scale * 100]}
              onValueChange={([v]) => updateParam('scale', v / 100)}
              min={50}
              max={300}
              step={10}
            />
          </div>

          {/* Color & Opacity */}
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1">
              <label className="text-[10px] text-gray-500">{t('comicDrama.effectsLibrary.color', '颜色')}</label>
              <input
                type="color"
                value={params.color}
                onChange={(e) => updateParam('color', e.target.value)}
                className="h-5 w-5 cursor-pointer"
              />
            </div>
            <div className="flex flex-1 items-center gap-1">
              <label className="text-[10px] text-gray-500">{t('comicDrama.effectsLibrary.opacity', '透明度')}</label>
              <Slider
                value={[params.opacity]}
                onValueChange={([v]) => updateParam('opacity', v)}
                min={0}
                max={100}
                step={1}
                className="flex-1"
              />
              <Input
                type="number"
                className="h-5 w-10 text-[10px]"
                value={params.opacity}
                min={0}
                max={100}
                onChange={(e) => updateParam('opacity', Number(e.target.value))}
              />
            </div>
          </div>

          {/* Animation toggle */}
          <div className="flex items-center justify-between">
            <label className="text-[10px] text-gray-500">
              {t('comicDrama.effectsLibrary.animated', '启用动画（视频模式）')}
            </label>
            <Switch checked={params.animated} onCheckedChange={(v) => updateParam('animated', v)} />
          </div>
        </div>
      )}

      {/* Preset combos */}
      <div className="border-t px-3 py-2">
        <div className="mb-1.5 flex items-center justify-between">
          <span className="font-medium text-gray-600 text-xs">
            {t('comicDrama.effectsLibrary.presets', '特效预设')}
          </span>
          <Button variant="ghost" size="sm" className="h-5 text-[10px]">
            <Save className="mr-1 h-3 w-3" />
            {t('comicDrama.effectsLibrary.saveCombo', '保存当前组合')}
          </Button>
        </div>
        <div className="max-h-36 space-y-2 overflow-y-auto">
          {PRESET_COMBOS.map((group) => (
            <div key={group.group}>
              <span className="font-medium text-[10px] text-gray-400">{group.group}</span>
              <div className="mt-0.5 flex flex-wrap gap-1">
                {group.items.map((item) => (
                  <Tooltip key={item.name} content={item.effects.join(' + ')}>
                    <Button variant="outline" size="sm" className="h-5 text-[10px]">
                      {item.name}
                    </Button>
                  </Tooltip>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

export default EffectsLibrary
export type { EffectsLibraryProps, EffectParams }
