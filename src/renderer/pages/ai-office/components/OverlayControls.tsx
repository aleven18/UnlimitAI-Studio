import { Button, SegmentedControl, Tooltip } from '@cherrystudio/ui'
import type { AnimationState, CAMERA_PRESETS } from '@renderer/components/AIOffice'
import { cn } from '@renderer/utils'
import { Camera, Coffee, Eye, Heart, Home, Maximize, Mic, Monitor, Plus, Smile } from 'lucide-react'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'

import type { PerformanceLevel } from '../useAdaptivePerformance'

type AvatarStyle = 'realistic' | 'cartoon' | 'q'
type AvatarMode = 'builtin' | 'vrm'
type CameraPresetKey = keyof typeof CAMERA_PRESETS
type VrmModelEntry = { id: string; label: string; path: string }

interface OverlayControlsProps {
  sceneReady: boolean
  animationState: AnimationState
  sendEvent: (event: { type: string }) => void
  isDark: boolean
  cameraPreset: CameraPresetKey
  onCameraPresetChange: (val: CameraPresetKey) => void
  avatarMode: AvatarMode
  onAvatarModeChange: (val: AvatarMode) => void
  avatarStyle: AvatarStyle
  onAvatarStyleChange: (val: AvatarStyle) => void
  vrmModels: VrmModelEntry[]
  selectedVrmModelId: string
  onVrmModelChange: (id: string) => void
  onImportVrm: () => void
  healthPanelVisible: boolean
  smartHomePanelVisible: boolean
  nutritionPanelVisible: boolean
  onTogglePanel: (panel: 'health' | 'smartHome' | 'nutrition') => void
  autoRotate: boolean
  onToggleAutoRotate: () => void
  postProcessingEnabled: boolean
  onTogglePostProcessing: () => void
  onScreenshot: () => void
  fpsReport: { fps: number; tick: number }
  performanceLevel: PerformanceLevel
}

export function OverlayControls({
  sceneReady,
  animationState,
  sendEvent,
  isDark,
  cameraPreset,
  onCameraPresetChange,
  avatarMode,
  onAvatarModeChange,
  avatarStyle,
  onAvatarStyleChange,
  vrmModels,
  selectedVrmModelId,
  onVrmModelChange,
  onImportVrm,
  healthPanelVisible,
  smartHomePanelVisible,
  nutritionPanelVisible,
  onTogglePanel,
  autoRotate,
  onToggleAutoRotate,
  postProcessingEnabled,
  onTogglePostProcessing,
  onScreenshot,
  fpsReport,
  performanceLevel
}: OverlayControlsProps) {
  const { t } = useTranslation()

  const styleOptions = useMemo(
    () => [
      { label: t('ai_office.style.cartoon', '卡通'), value: 'cartoon' as AvatarStyle },
      { label: t('ai_office.style.q', 'Q版'), value: 'q' as AvatarStyle },
      { label: t('ai_office.style.realistic', '写实'), value: 'realistic' as AvatarStyle }
    ],
    [t]
  )

  const avatarModeOptions = useMemo(
    () => [
      { label: t('ai_office.mode.builtin', '内置'), value: 'builtin' as AvatarMode },
      { label: 'VRM', value: 'vrm' as AvatarMode }
    ],
    [t]
  )

  const cameraPresetOptions = useMemo(
    () => [
      { label: t('ai_office.camera.overview', '全景'), value: 'overview' as CameraPresetKey },
      { label: t('ai_office.camera.front-close', '正面'), value: 'front-close' as CameraPresetKey },
      { label: t('ai_office.camera.side-profile', '侧面'), value: 'side-profile' as CameraPresetKey },
      {
        label: t('ai_office.camera.over-shoulder', '过肩'),
        value: 'over-shoulder' as CameraPresetKey
      },
      { label: t('ai_office.camera.low-angle', '仰角'), value: 'low-angle' as CameraPresetKey }
    ],
    [t]
  )

  return (
    <>
      {/* Overlay Controls — visible only after scene is ready */}
      {sceneReady && (
        <div className="absolute right-4 bottom-4 left-4 flex items-end justify-between">
          {/* Left column: animation buttons + camera presets */}
          <div className="flex flex-col gap-2">
            <div className="flex gap-2">
              <Tooltip content={`${t('ai_office.action.idle', '待机')} [1]`}>
                <Button
                  variant={animationState === 'idle' ? 'default' : 'outline'}
                  size="icon-sm"
                  aria-label={t('ai_office.action.idle', '待机')}
                  onClick={() => {
                    if (animationState !== 'idle') {
                      const stopEvent = {
                        talking: { type: 'STOP_TALKING' as const },
                        working: { type: 'STOP_WORKING' as const },
                        resting: { type: 'STOP_RESTING' as const }
                      }[animationState]
                      sendEvent(stopEvent)
                    }
                  }}>
                  <Smile className="size-4" />
                </Button>
              </Tooltip>
              <Tooltip content={`${t('ai_office.action.talking', '对话')} [2]`}>
                <Button
                  variant={animationState === 'talking' ? 'default' : 'outline'}
                  size="icon-sm"
                  aria-label={t('ai_office.action.talking', '对话')}
                  onClick={() =>
                    sendEvent(animationState === 'talking' ? { type: 'STOP_TALKING' } : { type: 'START_TALKING' })
                  }>
                  <Mic className="size-4" />
                </Button>
              </Tooltip>
              <Tooltip content={`${t('ai_office.action.working', '工作')} [3]`}>
                <Button
                  variant={animationState === 'working' ? 'default' : 'outline'}
                  size="icon-sm"
                  aria-label={t('ai_office.action.working', '工作')}
                  onClick={() =>
                    sendEvent(animationState === 'working' ? { type: 'STOP_WORKING' } : { type: 'START_WORKING' })
                  }>
                  <Monitor className="size-4" />
                </Button>
              </Tooltip>
              <Tooltip content={`${t('ai_office.action.resting', '休息')} [4]`}>
                <Button
                  variant={animationState === 'resting' ? 'default' : 'outline'}
                  size="icon-sm"
                  aria-label={t('ai_office.action.resting', '休息')}
                  onClick={() =>
                    sendEvent(animationState === 'resting' ? { type: 'STOP_RESTING' } : { type: 'START_RESTING' })
                  }>
                  <Coffee className="size-4" />
                </Button>
              </Tooltip>
            </div>

            {/* Camera presets */}
            <div className="flex items-center gap-2">
              <Camera className={cn('size-4', isDark ? 'text-white/60' : 'text-black/40')} />
              <SegmentedControl
                options={cameraPresetOptions}
                value={cameraPreset}
                onValueChange={(val) => onCameraPresetChange(val)}
                size="sm"
                aria-label={t('ai_office.camera.preset', '相机预设')}
              />
            </div>
          </div>

          {/* Right column: mode + style + utility buttons */}
          <div className="flex flex-col items-end gap-2">
            <div className="flex items-center gap-2">
              <SegmentedControl
                options={avatarModeOptions}
                value={avatarMode}
                onValueChange={(val) => onAvatarModeChange(val)}
                size="sm"
                aria-label={t('ai_office.mode.preset', 'Avatar 模式')}
              />
            </div>

            {avatarMode === 'builtin' && (
              <div className="flex items-center gap-2">
                <SegmentedControl
                  options={styleOptions}
                  value={avatarStyle}
                  onValueChange={(val) => onAvatarStyleChange(val)}
                  size="sm"
                  aria-label={t('ai_office.style.preset', '形象风格')}
                />
              </div>
            )}

            {avatarMode === 'vrm' && (
              <div className="flex items-center gap-2">
                <select
                  value={selectedVrmModelId}
                  onChange={(e) => onVrmModelChange(e.target.value)}
                  className={cn(
                    'h-7 rounded-md border px-2 text-xs outline-none',
                    isDark ? 'border-white/20 bg-black/60 text-white/80' : 'border-black/15 bg-white/80 text-black/70'
                  )}>
                  {vrmModels.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
                <Tooltip content={t('ai_office.vrm.import', '导入 VRM')}>
                  <Button size="icon-sm" variant="outline" onClick={onImportVrm}>
                    <Plus className="size-4" />
                  </Button>
                </Tooltip>
              </div>
            )}

            <div className="flex items-center gap-2">
              <Tooltip content={t('ai_office.health.toggle', '健康数据')}>
                <Button
                  size="icon-sm"
                  variant={healthPanelVisible ? 'default' : 'outline'}
                  aria-label={t('ai_office.health.toggle', '健康数据')}
                  onClick={() => onTogglePanel('health')}>
                  <Heart className="size-4" />
                </Button>
              </Tooltip>
              <Tooltip content={t('ai_office.smarthome.toggle', '智能家居')}>
                <Button
                  size="icon-sm"
                  variant={smartHomePanelVisible ? 'default' : 'outline'}
                  aria-label={t('ai_office.smarthome.toggle', '智能家居')}
                  onClick={() => onTogglePanel('smartHome')}>
                  <Home className="size-4" />
                </Button>
              </Tooltip>
              <Tooltip content={t('ai_office.nutrition.toggle', 'AI 营养师')}>
                <Button
                  size="icon-sm"
                  variant={nutritionPanelVisible ? 'default' : 'outline'}
                  aria-label={t('ai_office.nutrition.toggle', 'AI 营养师')}
                  onClick={() => onTogglePanel('nutrition')}>
                  <Coffee className="size-4" />
                </Button>
              </Tooltip>
              <Tooltip content={`${t('ai_office.camera.auto_rotate', '自动旋转')} [R]`}>
                <Button
                  size="icon-sm"
                  variant={autoRotate ? 'default' : 'outline'}
                  aria-label={t('ai_office.camera.auto_rotate', '自动旋转')}
                  onClick={onToggleAutoRotate}>
                  <Maximize className="size-4" />
                </Button>
              </Tooltip>
              <Tooltip content={`${t('ai_office.postprocessing.toggle', '特效开关')} [P]`}>
                <Button
                  size="icon-sm"
                  variant={postProcessingEnabled ? 'default' : 'outline'}
                  aria-label={t('ai_office.postprocessing.toggle', '特效开关')}
                  onClick={onTogglePostProcessing}>
                  <Eye className="size-4" />
                </Button>
              </Tooltip>
              <Tooltip content={`${t('ai_office.screenshot', '截图')} [C]`}>
                <Button
                  size="icon-sm"
                  variant="outline"
                  aria-label={t('ai_office.screenshot', '截图')}
                  onClick={onScreenshot}>
                  <Camera className="size-4" />
                </Button>
              </Tooltip>
            </div>
          </div>
        </div>
      )}

      {/* State indicator */}
      {sceneReady && (
        <div
          className={cn(
            'absolute top-4 left-4 rounded-md px-3 py-1.5',
            isDark ? 'bg-black/70' : 'bg-white/70 backdrop-blur-sm'
          )}>
          <span className={cn('text-sm', isDark ? 'text-white' : 'text-black/70')}>
            {animationState === 'idle' && t('ai_office.state.idle', '待机中')}
            {animationState === 'talking' && t('ai_office.state.talking', '对话中')}
            {animationState === 'working' &&
              (avatarMode === 'vrm' ? t('ai_office.state.thinking', '思考中') : t('ai_office.state.working', '工作中'))}
            {animationState === 'resting' && t('ai_office.state.resting', '休息中')}
          </span>
        </div>
      )}

      {/* FPS counter (dev only) */}
      {import.meta.env.DEV && sceneReady && (
        <div className="absolute top-4 right-4 flex flex-col items-end gap-1">
          <div className="rounded-md bg-black/50 px-3 py-1.5">
            <span className="font-mono text-green-400 text-sm">{fpsReport.fps} FPS</span>
            {performanceLevel !== 'high' && (
              <span className="ml-2 font-mono text-xs text-yellow-400">[{performanceLevel}]</span>
            )}
          </div>
        </div>
      )}
    </>
  )
}
