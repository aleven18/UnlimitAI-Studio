import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
  Button,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Slider,
  Switch
} from '@cherrystudio/ui'
import { Eye, EyeOff, Minus, Plus } from 'lucide-react'
import type { FC } from 'react'
import { useCallback, useState } from 'react'
import { useTranslation } from 'react-i18next'

const PAGE_PRESETS = [
  { key: 'a4', label: 'A4', w: 210, h: 297 },
  { key: 'b5', label: 'B5', w: 176, h: 250 },
  { key: '4k', label: '4K', w: 3840, h: 2160 },
  { key: '1080p', label: '1080p', w: 1920, h: 1080 },
  { key: 'custom', label: '自定义', w: 0, h: 0 }
] as const

const BORDER_STYLES = ['none', 'solid', 'dashed'] as const

interface GuideLine {
  id: string
  orientation: 'horizontal' | 'vertical'
  position: number
  visible: boolean
}

interface LayoutPrecisionState {
  canvasPreset: string
  canvasWidth: number
  canvasHeight: number
  orientation: 'landscape' | 'portrait'
  dpi: number
  bleedEnabled: boolean
  bleedWidth: number
  safeEnabled: boolean
  safeMargin: number
  globalGap: number
  horizontalGap: number
  verticalGap: number
  marginTop: number
  marginRight: number
  marginBottom: number
  marginLeft: number
  showGrid: boolean
  gridColor: string
  gridOpacity: number
  guides: GuideLine[]
  borderStyle: string
  borderWidth: number
  borderColor: string
  panelPadding: number
}

const DEFAULT_STATE: LayoutPrecisionState = {
  canvasPreset: 'a4',
  canvasWidth: 210,
  canvasHeight: 297,
  orientation: 'portrait',
  dpi: 300,
  bleedEnabled: false,
  bleedWidth: 3,
  safeEnabled: false,
  safeMargin: 5,
  globalGap: 8,
  horizontalGap: 8,
  verticalGap: 8,
  marginTop: 10,
  marginRight: 10,
  marginBottom: 10,
  marginLeft: 10,
  showGrid: false,
  gridColor: '#0088ff',
  gridOpacity: 30,
  guides: [],
  borderStyle: 'none',
  borderWidth: 1,
  borderColor: '#000000',
  panelPadding: 4
}

interface LayoutPrecisionPanelProps {
  value?: Partial<LayoutPrecisionState>
  onChange?: (state: LayoutPrecisionState) => void
}

const LayoutPrecisionPanel: FC<LayoutPrecisionPanelProps> = ({ value, onChange }) => {
  const { t } = useTranslation()
  const [state, setState] = useState<LayoutPrecisionState>({ ...DEFAULT_STATE, ...value })

  const update = useCallback(
    <K extends keyof LayoutPrecisionState>(key: K, val: LayoutPrecisionState[K]) => {
      const next = { ...state, [key]: val }
      setState(next)
      onChange?.(next)
    },
    [state, onChange]
  )

  const addGuide = () => {
    const guide: GuideLine = {
      id: `guide-${Date.now()}`,
      orientation: 'horizontal',
      position: 50,
      visible: true
    }
    update('guides', [...state.guides, guide])
  }

  const removeGuide = (id: string) => {
    update(
      'guides',
      state.guides.filter((g) => g.id !== id)
    )
  }

  const toggleGuide = (id: string) => {
    update(
      'guides',
      state.guides.map((g) => (g.id === id ? { ...g, visible: !g.visible } : g))
    )
  }

  return (
    <div className="flex h-full flex-col overflow-y-auto">
      {/* Page Settings */}
      <div className="space-y-3 border-b p-4">
        <h3 className="font-semibold text-gray-500 text-xs uppercase tracking-wider">
          {t('comicDrama.layoutPrecision.pageSettings', '页面设置')}
        </h3>

        {/* Canvas preset */}
        <div className="space-y-1">
          <label className="text-gray-600 text-xs">{t('comicDrama.layoutPrecision.canvasSize', '画布尺寸')}</label>
          <Select
            value={state.canvasPreset}
            onValueChange={(v) => {
              update('canvasPreset', v)
              const preset = PAGE_PRESETS.find((p) => p.key === v)
              if (preset && preset.w > 0) {
                update('canvasWidth', preset.w)
                update('canvasHeight', preset.h)
              }
            }}>
            <SelectTrigger className="h-8 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PAGE_PRESETS.map((p) => (
                <SelectItem key={p.key} value={p.key}>
                  {p.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Orientation toggle */}
        <div className="flex gap-2">
          <Button
            variant={state.orientation === 'portrait' ? 'default' : 'outline'}
            size="sm"
            className="h-7 flex-1 text-xs"
            onClick={() => {
              update('orientation', 'portrait')
              if (state.canvasWidth > state.canvasHeight) {
                const tmp = state.canvasWidth
                update('canvasWidth', state.canvasHeight)
                update('canvasHeight', tmp)
              }
            }}>
            {t('comicDrama.layoutPrecision.portrait', '竖版')}
          </Button>
          <Button
            variant={state.orientation === 'landscape' ? 'default' : 'outline'}
            size="sm"
            className="h-7 flex-1 text-xs"
            onClick={() => {
              update('orientation', 'landscape')
              if (state.canvasHeight > state.canvasWidth) {
                const tmp = state.canvasHeight
                update('canvasHeight', state.canvasWidth)
                update('canvasWidth', tmp)
              }
            }}>
            {t('comicDrama.layoutPrecision.landscape', '横版')}
          </Button>
        </div>

        {/* DPI */}
        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <label className="text-gray-600 text-xs">DPI</label>
            <Input
              type="number"
              className="h-6 w-16 text-xs"
              value={state.dpi}
              min={72}
              max={600}
              onChange={(e) => update('dpi', Number(e.target.value))}
            />
          </div>
          <Slider value={[state.dpi]} onValueChange={([v]) => update('dpi', v)} min={72} max={600} step={1} />
        </div>

        {/* Bleed */}
        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <label className="text-gray-600 text-xs">{t('comicDrama.layoutPrecision.bleed', '出血线')}</label>
            <Switch checked={state.bleedEnabled} onCheckedChange={(v) => update('bleedEnabled', v)} />
          </div>
          {state.bleedEnabled && (
            <div className="flex items-center gap-1">
              <Input
                type="number"
                className="h-6 w-16 text-xs"
                value={state.bleedWidth}
                min={0}
                max={5}
                step={0.5}
                onChange={(e) => update('bleedWidth', Number(e.target.value))}
              />
              <span className="text-gray-400 text-xs">mm</span>
            </div>
          )}
        </div>

        {/* Safe zone */}
        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <label className="text-gray-600 text-xs">{t('comicDrama.layoutPrecision.safeZone', '安全区')}</label>
            <Switch checked={state.safeEnabled} onCheckedChange={(v) => update('safeEnabled', v)} />
          </div>
          {state.safeEnabled && (
            <div className="flex items-center gap-1">
              <Input
                type="number"
                className="h-6 w-16 text-xs"
                value={state.safeMargin}
                min={3}
                max={10}
                step={1}
                onChange={(e) => update('safeMargin', Number(e.target.value))}
              />
              <span className="text-gray-400 text-xs">mm</span>
            </div>
          )}
        </div>
      </div>

      {/* Gap Controls */}
      <div className="space-y-3 border-b p-4">
        <h3 className="font-semibold text-gray-500 text-xs uppercase tracking-wider">
          {t('comicDrama.layoutPrecision.spacing', '间距控制')}
        </h3>

        {/* Global gap */}
        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <label className="text-gray-600 text-xs">{t('comicDrama.layoutPrecision.globalGap', '全局间距')}</label>
            <Input
              type="number"
              className="h-6 w-14 text-xs"
              value={state.globalGap}
              onChange={(e) => update('globalGap', Number(e.target.value))}
            />
          </div>
          <Slider value={[state.globalGap]} onValueChange={([v]) => update('globalGap', v)} min={0} max={40} step={1} />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <label className="text-gray-500 text-xs">{t('comicDrama.layoutPrecision.hGap', '水平')}</label>
            <Input
              type="number"
              className="h-7 text-xs"
              value={state.horizontalGap}
              onChange={(e) => update('horizontalGap', Number(e.target.value))}
            />
          </div>
          <div className="space-y-1">
            <label className="text-gray-500 text-xs">{t('comicDrama.layoutPrecision.vGap', '垂直')}</label>
            <Input
              type="number"
              className="h-7 text-xs"
              value={state.verticalGap}
              onChange={(e) => update('verticalGap', Number(e.target.value))}
            />
          </div>
        </div>

        {/* Margins */}
        <div className="space-y-2">
          <span className="font-medium text-gray-600 text-xs">{t('comicDrama.layoutPrecision.margins', '外边距')}</span>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-0.5">
              <label className="text-gray-400 text-xs">{t('comicDrama.layoutPrecision.marginTop', '上')}</label>
              <Input
                type="number"
                className="h-7 text-xs"
                value={state.marginTop}
                onChange={(e) => update('marginTop', Number(e.target.value))}
              />
            </div>
            <div className="space-y-0.5">
              <label className="text-gray-400 text-xs">{t('comicDrama.layoutPrecision.marginRight', '右')}</label>
              <Input
                type="number"
                className="h-7 text-xs"
                value={state.marginRight}
                onChange={(e) => update('marginRight', Number(e.target.value))}
              />
            </div>
            <div className="space-y-0.5">
              <label className="text-gray-400 text-xs">{t('comicDrama.layoutPrecision.marginBottom', '下')}</label>
              <Input
                type="number"
                className="h-7 text-xs"
                value={state.marginBottom}
                onChange={(e) => update('marginBottom', Number(e.target.value))}
              />
            </div>
            <div className="space-y-0.5">
              <label className="text-gray-400 text-xs">{t('comicDrama.layoutPrecision.marginLeft', '左')}</label>
              <Input
                type="number"
                className="h-7 text-xs"
                value={state.marginLeft}
                onChange={(e) => update('marginLeft', Number(e.target.value))}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Grid & Guides */}
      <div className="space-y-3 border-b p-4">
        <h3 className="font-semibold text-gray-500 text-xs uppercase tracking-wider">
          {t('comicDrama.layoutPrecision.gridGuides', '网格与参考线')}
        </h3>

        <div className="flex items-center justify-between">
          <label className="text-gray-600 text-xs">{t('comicDrama.layoutPrecision.showGrid', '显示网格')}</label>
          <Switch checked={state.showGrid} onCheckedChange={(v) => update('showGrid', v)} />
        </div>

        {state.showGrid && (
          <div className="flex items-center gap-2">
            <input
              type="color"
              className="h-6 w-6 cursor-pointer rounded border"
              value={state.gridColor}
              onChange={(e) => update('gridColor', e.target.value)}
            />
            <Slider
              value={[state.gridOpacity]}
              onValueChange={([v]) => update('gridOpacity', v)}
              min={5}
              max={80}
              step={5}
              className="flex-1"
            />
            <span className="text-gray-400 text-xs">{state.gridOpacity}%</span>
          </div>
        )}

        {/* Guide lines */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-gray-600 text-xs">{t('comicDrama.layoutPrecision.guides', '参考线')}</span>
            <Button variant="ghost" size="sm" className="h-6 text-xs" onClick={addGuide}>
              <Plus className="mr-1 h-3 w-3" />
              {t('comicDrama.layoutPrecision.addGuide', '添加')}
            </Button>
          </div>
          {state.guides.map((g) => (
            <div key={g.id} className="flex items-center gap-1 rounded bg-gray-50 px-2 py-1">
              <select
                className="h-5 rounded border bg-white px-1 text-xs"
                value={g.orientation}
                onChange={(e) => {
                  update(
                    'guides',
                    state.guides.map((gg) =>
                      gg.id === g.id ? { ...gg, orientation: e.target.value as 'horizontal' | 'vertical' } : gg
                    )
                  )
                }}>
                <option value="horizontal">H</option>
                <option value="vertical">V</option>
              </select>
              <Input
                type="number"
                className="h-5 w-14 text-xs"
                value={g.position}
                onChange={(e) => {
                  update(
                    'guides',
                    state.guides.map((gg) => (gg.id === g.id ? { ...gg, position: Number(e.target.value) } : gg))
                  )
                }}
              />
              <Button variant="ghost" size="icon" className="h-5 w-5" onClick={() => toggleGuide(g.id)}>
                {g.visible ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3 text-gray-400" />}
              </Button>
              <Button variant="ghost" size="icon" className="h-5 w-5 text-red-400" onClick={() => removeGuide(g.id)}>
                <Minus className="h-3 w-3" />
              </Button>
            </div>
          ))}
        </div>
      </div>

      {/* Panel Border */}
      <div className="space-y-3 p-4">
        <h3 className="font-semibold text-gray-500 text-xs uppercase tracking-wider">
          {t('comicDrama.layoutPrecision.panelBorder', '面板边框')}
        </h3>

        <div className="space-y-1">
          <label className="text-gray-600 text-xs">{t('comicDrama.layoutPrecision.borderStyle', '边框样式')}</label>
          <Select value={state.borderStyle} onValueChange={(v) => update('borderStyle', v)}>
            <SelectTrigger className="h-8 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {BORDER_STYLES.map((s) => (
                <SelectItem key={s} value={s}>
                  {t(`comicDrama.layoutPrecision.border_${s}`, s)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {state.borderStyle !== 'none' && (
          <>
            <div className="flex items-center gap-2">
              <Input
                type="number"
                className="h-7 w-16 text-xs"
                value={state.borderWidth}
                min={0}
                max={10}
                onChange={(e) => update('borderWidth', Number(e.target.value))}
              />
              <span className="text-gray-400 text-xs">px</span>
              <input
                type="color"
                className="h-6 w-6 cursor-pointer rounded border"
                value={state.borderColor}
                onChange={(e) => update('borderColor', e.target.value)}
              />
            </div>
          </>
        )}

        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <label className="text-gray-600 text-xs">
              {t('comicDrama.layoutPrecision.panelPadding', '面板内边距')}
            </label>
            <Input
              type="number"
              className="h-6 w-14 text-xs"
              value={state.panelPadding}
              onChange={(e) => update('panelPadding', Number(e.target.value))}
            />
          </div>
          <Slider
            value={[state.panelPadding]}
            onValueChange={([v]) => update('panelPadding', v)}
            min={0}
            max={20}
            step={1}
          />
        </div>
      </div>
    </div>
  )
}

export default LayoutPrecisionPanel
export type { LayoutPrecisionPanelProps, LayoutPrecisionState }
