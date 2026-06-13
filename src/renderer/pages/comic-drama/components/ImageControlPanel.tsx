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
  Spinner,
  Switch,
  Tooltip
} from '@cherrystudio/ui'
import { Dices, Lock, LockOpen, RotateCcw, Save } from 'lucide-react'
import type { FC } from 'react'
import { useCallback, useState } from 'react'
import { useTranslation } from 'react-i18next'

// Resolution presets
const RESOLUTION_PRESETS = [
  { label: '512×512', w: 512, h: 512 },
  { label: '768×768', w: 768, h: 768 },
  { label: '768×1024', w: 768, h: 1024 },
  { label: '1024×768', w: 1024, h: 768 },
  { label: '1024×1024', w: 1024, h: 1024 },
  { label: '1024×1536', w: 1024, h: 1536 },
  { label: '1536×1024', w: 1536, h: 1024 },
  { label: '2048×2048', w: 2048, h: 2048 }
] as const

const SAMPLERS = ['euler', 'euler_a', 'dpm++_2m', 'dpm++_sde', 'karras'] as const
const SCHEDULERS = ['automatic', 'karras', 'exponential'] as const
const QUALITY_PRESETS = ['draft', 'standard', 'high', 'ultra'] as const
const FACE_RESTORE = ['CodeFormer', 'GFPGAN'] as const
const REF_TYPES = ['face', 'style', 'subject'] as const

const SAMPLE_PRESETS = [
  { id: 'anime-hd', label: '动漫高清' },
  { id: 'realistic-photo', label: '写实照片' },
  { id: 'manga-bw', label: '黑白漫画' },
  { id: 'watercolor-soft', label: '水彩柔绘' },
  { id: 'oil-painting', label: '油画质感' },
  { id: 'pixel-art', label: '像素风' }
] as const

interface ImageControlState {
  width: number
  height: number
  seed: number
  seedLocked: boolean
  batchSize: number
  steps: number
  cfgScale: number
  sampler: string
  scheduler: string
  refWeight: number
  refType: string
  creativity: number
  quality: string
  faceRestore: boolean
  faceRestoreMethod: string
  hdFix: boolean
  hdScale: number
  hdSteps: number
  hdDenoise: number
}

const DEFAULT_STATE: ImageControlState = {
  width: 1024,
  height: 1024,
  seed: -1,
  seedLocked: false,
  batchSize: 1,
  steps: 28,
  cfgScale: 7,
  sampler: 'euler_a',
  scheduler: 'automatic',
  refWeight: 0.7,
  refType: 'face',
  creativity: 0.5,
  quality: 'standard',
  faceRestore: false,
  faceRestoreMethod: 'CodeFormer',
  hdFix: false,
  hdScale: 2,
  hdSteps: 15,
  hdDenoise: 0.4
}

interface ImageControlPanelProps {
  value?: Partial<ImageControlState>
  onChange?: (state: ImageControlState) => void
  /** When true, shows a loading overlay indicating image is being generated */
  isGenerating?: boolean
}

const ImageControlPanel: FC<ImageControlPanelProps> = ({ value, onChange, isGenerating = false }) => {
  const { t } = useTranslation()
  const [state, setState] = useState<ImageControlState>({ ...DEFAULT_STATE, ...value })

  const update = useCallback(
    <K extends keyof ImageControlState>(key: K, val: ImageControlState[K]) => {
      const next = { ...state, [key]: val }
      setState(next)
      onChange?.(next)
    },
    [state, onChange]
  )

  const randomizeSeed = () => update('seed', Math.floor(Math.random() * 2 ** 32))

  const resetDefaults = () => {
    setState(DEFAULT_STATE)
    onChange?.(DEFAULT_STATE)
  }

  const savePreset = () => {
    // TODO: persist to user preset storage
  }

  return (
    <div className="relative flex h-full flex-col overflow-y-auto">
      {/* Loading overlay when generating */}
      {isGenerating && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-white/60 backdrop-blur-sm">
          <div className="flex flex-col items-center gap-2">
            <Spinner className="h-6 w-6" />
            <span className="text-muted-foreground text-xs">
              {t('comicDrama.imageControl.generating', '正在生成图片...')}
            </span>
          </div>
        </div>
      )}
      {/* Basic Controls */}
      <div className="space-y-3 border-b p-4">
        <h3 className="font-semibold text-gray-500 text-xs uppercase tracking-wider">
          {t('comicDrama.imageControl.basic', '基础控制')}
        </h3>

        {/* Resolution */}
        <div className="space-y-1">
          <label className="text-gray-600 text-xs">{t('comicDrama.imageControl.resolution', '分辨率')}</label>
          <Select
            value={`${state.width}x${state.height}`}
            onValueChange={(v) => {
              const [w, h] = v.split('x').map(Number)
              update('width', w)
              update('height', h)
            }}>
            <SelectTrigger className="h-8 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {RESOLUTION_PRESETS.map((p) => (
                <SelectItem key={p.label} value={`${p.w}x${p.h}`}>
                  {p.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className="flex gap-2">
            <Input
              type="number"
              className="h-7 text-xs"
              value={state.width}
              onChange={(e) => update('width', Number(e.target.value))}
              placeholder="W"
            />
            <span className="flex items-center text-gray-400 text-xs">×</span>
            <Input
              type="number"
              className="h-7 text-xs"
              value={state.height}
              onChange={(e) => update('height', Number(e.target.value))}
              placeholder="H"
            />
          </div>
        </div>

        {/* Seed */}
        <div className="space-y-1">
          <label className="text-gray-600 text-xs">{t('comicDrama.imageControl.seed', '种子值')}</label>
          <div className="flex items-center gap-1">
            <Input
              type="number"
              className="h-7 flex-1 text-xs"
              value={state.seed}
              onChange={(e) => update('seed', Number(e.target.value))}
            />
            <Tooltip content={t('comicDrama.imageControl.randomSeed', '随机种子')}>
              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={randomizeSeed}>
                <Dices className="h-3.5 w-3.5" />
              </Button>
            </Tooltip>
            <Tooltip
              content={
                state.seedLocked
                  ? t('comicDrama.imageControl.unlock', '解锁种子')
                  : t('comicDrama.imageControl.lock', '锁定种子')
              }>
              <Button
                variant={state.seedLocked ? 'default' : 'ghost'}
                size="icon"
                className="h-7 w-7"
                onClick={() => update('seedLocked', !state.seedLocked)}>
                {state.seedLocked ? <Lock className="h-3.5 w-3.5" /> : <LockOpen className="h-3.5 w-3.5" />}
              </Button>
            </Tooltip>
          </div>
        </div>

        {/* Batch size */}
        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <label className="text-gray-600 text-xs">{t('comicDrama.imageControl.batchSize', '批量生成数')}</label>
            <span className="font-mono text-gray-500 text-xs">{state.batchSize}</span>
          </div>
          <Slider value={[state.batchSize]} onValueChange={([v]) => update('batchSize', v)} min={1} max={4} step={1} />
        </div>
      </div>

      <Accordion type="multiple" defaultValue={['sampling']} className="px-4">
        {/* Sampling Controls */}
        <AccordionItem value="sampling">
          <AccordionTrigger className="font-semibold text-gray-500 text-xs uppercase tracking-wider">
            {t('comicDrama.imageControl.sampling', '采样控制')}
          </AccordionTrigger>
          <AccordionContent className="space-y-3">
            {/* Steps */}
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label className="text-gray-600 text-xs">{t('comicDrama.imageControl.steps', '采样步数')}</label>
                <Input
                  type="number"
                  className="h-6 w-16 text-xs"
                  value={state.steps}
                  onChange={(e) => update('steps', Number(e.target.value))}
                />
              </div>
              <Slider value={[state.steps]} onValueChange={([v]) => update('steps', v)} min={10} max={50} step={1} />
            </div>

            {/* CFG Scale */}
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label className="text-gray-600 text-xs">{t('comicDrama.imageControl.cfgScale', 'CFG Scale')}</label>
                <Input
                  type="number"
                  className="h-6 w-16 text-xs"
                  value={state.cfgScale}
                  step={0.5}
                  onChange={(e) => update('cfgScale', Number(e.target.value))}
                />
              </div>
              <Slider
                value={[state.cfgScale]}
                onValueChange={([v]) => update('cfgScale', v)}
                min={1}
                max={30}
                step={0.5}
              />
            </div>

            {/* Sampler */}
            <div className="space-y-1">
              <label className="text-gray-600 text-xs">{t('comicDrama.imageControl.sampler', '采样器')}</label>
              <Select value={state.sampler} onValueChange={(v) => update('sampler', v)}>
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SAMPLERS.map((s) => (
                    <SelectItem key={s} value={s}>
                      {s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Scheduler */}
            <div className="space-y-1">
              <label className="text-gray-600 text-xs">{t('comicDrama.imageControl.scheduler', '调度器')}</label>
              <Select value={state.scheduler} onValueChange={(v) => update('scheduler', v)}>
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SCHEDULERS.map((s) => (
                    <SelectItem key={s} value={s}>
                      {s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </AccordionContent>
        </AccordionItem>

        {/* Kling Controls */}
        <AccordionItem value="kling">
          <AccordionTrigger className="font-semibold text-gray-500 text-xs uppercase tracking-wider">
            {t('comicDrama.imageControl.kling', 'Kling 专用')}
          </AccordionTrigger>
          <AccordionContent className="space-y-3">
            {/* Reference weight */}
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label className="text-gray-600 text-xs">{t('comicDrama.imageControl.refWeight', '参考图权重')}</label>
                <Input
                  type="number"
                  className="h-6 w-16 text-xs"
                  value={state.refWeight}
                  step={0.05}
                  onChange={(e) => update('refWeight', Number(e.target.value))}
                />
              </div>
              <Slider
                value={[state.refWeight]}
                onValueChange={([v]) => update('refWeight', v)}
                min={0.3}
                max={1.0}
                step={0.05}
              />
            </div>

            {/* Reference type */}
            <div className="space-y-1">
              <label className="text-gray-600 text-xs">{t('comicDrama.imageControl.refType', '参考类型')}</label>
              <Select value={state.refType} onValueChange={(v) => update('refType', v)}>
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {REF_TYPES.map((rt) => (
                    <SelectItem key={rt} value={rt}>
                      {t(`comicDrama.imageControl.refType_${rt}`, rt)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Creativity */}
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label className="text-gray-600 text-xs">{t('comicDrama.imageControl.creativity', '创造性')}</label>
                <Input
                  type="number"
                  className="h-6 w-16 text-xs"
                  value={state.creativity}
                  step={0.05}
                  onChange={(e) => update('creativity', Number(e.target.value))}
                />
              </div>
              <Slider
                value={[state.creativity]}
                onValueChange={([v]) => update('creativity', v)}
                min={0.3}
                max={0.9}
                step={0.05}
              />
            </div>
          </AccordionContent>
        </AccordionItem>

        {/* Quality Controls */}
        <AccordionItem value="quality">
          <AccordionTrigger className="font-semibold text-gray-500 text-xs uppercase tracking-wider">
            {t('comicDrama.imageControl.quality', '质量控制')}
          </AccordionTrigger>
          <AccordionContent className="space-y-3">
            {/* Quality preset */}
            <div className="space-y-1">
              <label className="text-gray-600 text-xs">{t('comicDrama.imageControl.qualityPreset', '质量预设')}</label>
              <Select value={state.quality} onValueChange={(v) => update('quality', v)}>
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {QUALITY_PRESETS.map((q) => (
                    <SelectItem key={q} value={q}>
                      {t(`comicDrama.imageControl.quality_${q}`, q)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Face restore */}
            <div className="flex items-center justify-between">
              <label className="text-gray-600 text-xs">{t('comicDrama.imageControl.faceRestore', '面部修复')}</label>
              <Switch checked={state.faceRestore} onCheckedChange={(v) => update('faceRestore', v)} />
            </div>
            {state.faceRestore && (
              <Select value={state.faceRestoreMethod} onValueChange={(v) => update('faceRestoreMethod', v)}>
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {FACE_RESTORE.map((m) => (
                    <SelectItem key={m} value={m}>
                      {m}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}

            {/* HD fix */}
            <div className="flex items-center justify-between">
              <label className="text-gray-600 text-xs">{t('comicDrama.imageControl.hdFix', '高清修复')}</label>
              <Switch checked={state.hdFix} onCheckedChange={(v) => update('hdFix', v)} />
            </div>
            {state.hdFix && (
              <div className="space-y-2 rounded-md bg-gray-50 p-2">
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="text-gray-500 text-xs">{t('comicDrama.imageControl.hdScale', '倍率')}</label>
                    <span className="font-mono text-xs">{state.hdScale}x</span>
                  </div>
                  <Slider
                    value={[state.hdScale]}
                    onValueChange={([v]) => update('hdScale', v)}
                    min={1.5}
                    max={4}
                    step={0.5}
                  />
                </div>
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="text-gray-500 text-xs">{t('comicDrama.imageControl.hdSteps', '步数')}</label>
                    <Input
                      type="number"
                      className="h-6 w-14 text-xs"
                      value={state.hdSteps}
                      onChange={(e) => update('hdSteps', Number(e.target.value))}
                    />
                  </div>
                  <Slider
                    value={[state.hdSteps]}
                    onValueChange={([v]) => update('hdSteps', v)}
                    min={5}
                    max={30}
                    step={1}
                  />
                </div>
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="text-gray-500 text-xs">{t('comicDrama.imageControl.hdDenoise', '降噪')}</label>
                    <Input
                      type="number"
                      className="h-6 w-14 text-xs"
                      value={state.hdDenoise}
                      step={0.05}
                      onChange={(e) => update('hdDenoise', Number(e.target.value))}
                    />
                  </div>
                  <Slider
                    value={[state.hdDenoise]}
                    onValueChange={([v]) => update('hdDenoise', v)}
                    min={0.1}
                    max={0.8}
                    step={0.05}
                  />
                </div>
              </div>
            )}
          </AccordionContent>
        </AccordionItem>
      </Accordion>

      {/* Preset bar */}
      <div className="mt-auto border-t p-4">
        <h4 className="mb-2 font-semibold text-gray-500 text-xs uppercase tracking-wider">
          {t('comicDrama.imageControl.presets', '预设')}
        </h4>
        <div className="mb-3 flex gap-2 overflow-x-auto pb-1">
          {SAMPLE_PRESETS.map((p) => (
            <button
              key={p.id}
              className="shrink-0 rounded-md border px-3 py-1.5 text-xs transition-colors hover:border-blue-300 hover:bg-blue-50"
              onClick={() => {
                // TODO: load preset
              }}>
              {p.label}
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" className="flex-1 text-xs" onClick={savePreset}>
            <Save className="mr-1 h-3 w-3" />
            {t('comicDrama.imageControl.savePreset', '保存参数')}
          </Button>
          <Button variant="ghost" size="sm" className="flex-1 text-xs" onClick={resetDefaults}>
            <RotateCcw className="mr-1 h-3 w-3" />
            {t('comicDrama.imageControl.reset', '重置默认')}
          </Button>
        </div>
      </div>
    </div>
  )
}

export default ImageControlPanel
export type { ImageControlPanelProps, ImageControlState }
