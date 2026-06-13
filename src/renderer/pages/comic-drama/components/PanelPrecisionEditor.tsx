import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
  Button,
  Input,
  Slider,
  Switch,
  Tooltip
} from '@cherrystudio/ui'
import { AlignCenterHorizontal, AlignCenterVertical, Lock, LockOpen } from 'lucide-react'
import type { FC } from 'react'
import { useCallback, useState } from 'react'
import { useTranslation } from 'react-i18next'

const GRID_SIZES = [8, 16, 32] as const

interface PanelPrecisionState {
  x: number
  y: number
  width: number
  height: number
  lockAspectRatio: boolean
  rotation: number
  scale: number
  opacity: number
  borderRadius: number
  borderWidth: number
  borderColor: string
  shadowX: number
  shadowY: number
  shadowBlur: number
  shadowSpread: number
  shadowColor: string
  gridSize: number
  snapToGrid: boolean
  snapToEdge: boolean
  snapToCenter: boolean
  zIndex: number
}

const DEFAULT_STATE: PanelPrecisionState = {
  x: 0,
  y: 0,
  width: 400,
  height: 300,
  lockAspectRatio: false,
  rotation: 0,
  scale: 1.0,
  opacity: 100,
  borderRadius: 0,
  borderWidth: 0,
  borderColor: '#000000',
  shadowX: 0,
  shadowY: 0,
  shadowBlur: 0,
  shadowSpread: 0,
  shadowColor: '#000000',
  gridSize: 16,
  snapToGrid: false,
  snapToEdge: true,
  snapToCenter: true,
  zIndex: 1
}

interface PanelPrecisionEditorProps {
  value?: Partial<PanelPrecisionState>
  onChange?: (state: PanelPrecisionState) => void
}

const PanelPrecisionEditor: FC<PanelPrecisionEditorProps> = ({ value, onChange }) => {
  const { t } = useTranslation()
  const [state, setState] = useState<PanelPrecisionState>({ ...DEFAULT_STATE, ...value })

  const update = useCallback(
    <K extends keyof PanelPrecisionState>(key: K, val: PanelPrecisionState[K]) => {
      const next = { ...state, [key]: val }
      setState(next)
      onChange?.(next)
    },
    [state, onChange]
  )

  return (
    <div className="flex h-full flex-col gap-0 overflow-y-auto">
      {/* Position & Size */}
      <div className="space-y-3 border-b p-4">
        <h3 className="font-semibold text-gray-500 text-xs uppercase tracking-wider">
          {t('comicDrama.panelPrecision.position', '位置与尺寸')}
        </h3>

        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <label className="text-gray-600 text-xs">X (px)</label>
            <Input
              type="number"
              className="h-7 text-xs"
              value={state.x}
              onChange={(e) => update('x', Number(e.target.value))}
            />
          </div>
          <div className="space-y-1">
            <label className="text-gray-600 text-xs">Y (px)</label>
            <Input
              type="number"
              className="h-7 text-xs"
              value={state.y}
              onChange={(e) => update('y', Number(e.target.value))}
            />
          </div>
          <div className="space-y-1">
            <label className="text-gray-600 text-xs">W (px)</label>
            <Input
              type="number"
              className="h-7 text-xs"
              value={state.width}
              onChange={(e) => update('width', Number(e.target.value))}
            />
          </div>
          <div className="space-y-1">
            <label className="text-gray-600 text-xs">H (px)</label>
            <Input
              type="number"
              className="h-7 text-xs"
              value={state.height}
              onChange={(e) => update('height', Number(e.target.value))}
            />
          </div>
        </div>

        <div className="flex items-center justify-between">
          <label className="text-gray-600 text-xs">{t('comicDrama.panelPrecision.lockRatio', '锁定宽高比')}</label>
          <Switch checked={state.lockAspectRatio} onCheckedChange={(v) => update('lockAspectRatio', v)} />
        </div>
      </div>

      {/* Transform */}
      <div className="space-y-3 border-b p-4">
        <h3 className="font-semibold text-gray-500 text-xs uppercase tracking-wider">
          {t('comicDrama.panelPrecision.transform', '变换')}
        </h3>

        {/* Rotation */}
        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <label className="text-gray-600 text-xs">{t('comicDrama.panelPrecision.rotation', '旋转')}</label>
            <div className="flex items-center gap-1">
              <Input
                type="number"
                className="h-6 w-16 text-xs"
                value={state.rotation}
                onChange={(e) => update('rotation', Number(e.target.value))}
              />
              <span className="text-gray-400 text-xs">°</span>
            </div>
          </div>
          <Slider
            value={[state.rotation]}
            onValueChange={([v]) => update('rotation', v)}
            min={-180}
            max={180}
            step={1}
          />
        </div>

        {/* Scale */}
        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <label className="text-gray-600 text-xs">{t('comicDrama.panelPrecision.scale', '缩放')}</label>
            <Input
              type="number"
              className="h-6 w-16 text-xs"
              value={state.scale}
              step={0.1}
              onChange={(e) => update('scale', Number(e.target.value))}
            />
          </div>
          <Slider value={[state.scale]} onValueChange={([v]) => update('scale', v)} min={0.1} max={5.0} step={0.1} />
        </div>

        {/* Opacity */}
        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <label className="text-gray-600 text-xs">{t('comicDrama.panelPrecision.opacity', '透明度')}</label>
            <div className="flex items-center gap-1">
              <Input
                type="number"
                className="h-6 w-16 text-xs"
                value={state.opacity}
                onChange={(e) => update('opacity', Number(e.target.value))}
              />
              <span className="text-gray-400 text-xs">%</span>
            </div>
          </div>
          <Slider value={[state.opacity]} onValueChange={([v]) => update('opacity', v)} min={0} max={100} step={1} />
        </div>
      </div>

      {/* Appearance */}
      <div className="space-y-3 border-b p-4">
        <h3 className="font-semibold text-gray-500 text-xs uppercase tracking-wider">
          {t('comicDrama.panelPrecision.appearance', '外观')}
        </h3>

        {/* Border radius */}
        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <label className="text-gray-600 text-xs">{t('comicDrama.panelPrecision.borderRadius', '圆角')}</label>
            <div className="flex items-center gap-1">
              <Input
                type="number"
                className="h-6 w-16 text-xs"
                value={state.borderRadius}
                onChange={(e) => update('borderRadius', Number(e.target.value))}
              />
              <span className="text-gray-400 text-xs">%</span>
            </div>
          </div>
          <Slider
            value={[state.borderRadius]}
            onValueChange={([v]) => update('borderRadius', v)}
            min={0}
            max={50}
            step={1}
          />
        </div>

        {/* Border */}
        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <label className="text-gray-600 text-xs">{t('comicDrama.panelPrecision.borderWidth', '边框宽度')}</label>
            <div className="flex items-center gap-1">
              <Input
                type="number"
                className="h-6 w-14 text-xs"
                value={state.borderWidth}
                onChange={(e) => update('borderWidth', Number(e.target.value))}
              />
              <input
                type="color"
                className="h-6 w-6 cursor-pointer rounded border"
                value={state.borderColor}
                onChange={(e) => update('borderColor', e.target.value)}
              />
            </div>
          </div>
          <Slider
            value={[state.borderWidth]}
            onValueChange={([v]) => update('borderWidth', v)}
            min={0}
            max={10}
            step={1}
          />
        </div>

        {/* Shadow */}
        <div className="space-y-2 rounded-md bg-gray-50 p-2">
          <span className="font-medium text-gray-600 text-xs">{t('comicDrama.panelPrecision.shadow', '阴影')}</span>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-0.5">
              <label className="text-gray-500 text-xs">X</label>
              <Input
                type="number"
                className="h-6 text-xs"
                value={state.shadowX}
                onChange={(e) => update('shadowX', Number(e.target.value))}
              />
            </div>
            <div className="space-y-0.5">
              <label className="text-gray-500 text-xs">Y</label>
              <Input
                type="number"
                className="h-6 text-xs"
                value={state.shadowY}
                onChange={(e) => update('shadowY', Number(e.target.value))}
              />
            </div>
            <div className="space-y-0.5">
              <label className="text-gray-500 text-xs">{t('comicDrama.panelPrecision.blur', '模糊')}</label>
              <Input
                type="number"
                className="h-6 text-xs"
                value={state.shadowBlur}
                onChange={(e) => update('shadowBlur', Number(e.target.value))}
              />
            </div>
            <div className="space-y-0.5">
              <label className="text-gray-500 text-xs">{t('comicDrama.panelPrecision.spread', '扩展')}</label>
              <Input
                type="number"
                className="h-6 text-xs"
                value={state.shadowSpread}
                onChange={(e) => update('shadowSpread', Number(e.target.value))}
              />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <label className="text-gray-500 text-xs">{t('comicDrama.panelPrecision.shadowColor', '颜色')}</label>
            <input
              type="color"
              className="h-6 w-6 cursor-pointer rounded border"
              value={state.shadowColor}
              onChange={(e) => update('shadowColor', e.target.value)}
            />
          </div>
        </div>
      </div>

      {/* Grid & Alignment */}
      <Accordion type="multiple" defaultValue={[]} className="px-4">
        <AccordionItem value="grid">
          <AccordionTrigger className="font-semibold text-gray-500 text-xs uppercase tracking-wider">
            {t('comicDrama.panelPrecision.gridAlign', '网格与对齐')}
          </AccordionTrigger>
          <AccordionContent className="space-y-3">
            {/* Grid size */}
            <div className="space-y-1">
              <label className="text-gray-600 text-xs">{t('comicDrama.panelPrecision.gridSize', '网格大小')}</label>
              <div className="flex gap-2">
                {GRID_SIZES.map((g) => (
                  <Button
                    key={g}
                    variant={state.gridSize === g ? 'default' : 'outline'}
                    size="sm"
                    className="h-7 flex-1 text-xs"
                    onClick={() => update('gridSize', g)}>
                    {g}px
                  </Button>
                ))}
              </div>
            </div>

            {/* Snap switches */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-gray-600 text-xs">{t('comicDrama.panelPrecision.snapGrid', '吸附到网格')}</label>
                <Switch checked={state.snapToGrid} onCheckedChange={(v) => update('snapToGrid', v)} />
              </div>
              <div className="flex items-center justify-between">
                <label className="text-gray-600 text-xs">{t('comicDrama.panelPrecision.snapEdge', '吸附到边缘')}</label>
                <Switch checked={state.snapToEdge} onCheckedChange={(v) => update('snapToEdge', v)} />
              </div>
              <div className="flex items-center justify-between">
                <label className="text-gray-600 text-xs">
                  {t('comicDrama.panelPrecision.snapCenter', '吸附到中心线')}
                </label>
                <Switch checked={state.snapToCenter} onCheckedChange={(v) => update('snapToCenter', v)} />
              </div>
            </div>

            {/* Center buttons */}
            <div className="flex gap-2">
              <Tooltip content={t('comicDrama.panelPrecision.centerH', '水平居中')}>
                <Button variant="outline" size="sm" className="h-7 flex-1 text-xs">
                  <AlignCenterHorizontal className="mr-1 h-3 w-3" />
                  {t('comicDrama.panelPrecision.horizontal', '水平')}
                </Button>
              </Tooltip>
              <Tooltip content={t('comicDrama.panelPrecision.centerV', '垂直居中')}>
                <Button variant="outline" size="sm" className="h-7 flex-1 text-xs">
                  <AlignCenterVertical className="mr-1 h-3 w-3" />
                  {t('comicDrama.panelPrecision.vertical', '垂直')}
                </Button>
              </Tooltip>
            </div>

            {/* Z-Index */}
            <div className="space-y-1">
              <label className="text-gray-600 text-xs">{t('comicDrama.panelPrecision.zIndex', '层级 (zIndex)')}</label>
              <Input
                type="number"
                className="h-7 text-xs"
                value={state.zIndex}
                onChange={(e) => update('zIndex', Number(e.target.value))}
              />
            </div>
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </div>
  )
}

export default PanelPrecisionEditor
export type { PanelPrecisionEditorProps, PanelPrecisionState }
