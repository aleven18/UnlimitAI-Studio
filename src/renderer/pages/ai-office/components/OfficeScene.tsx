import { Canvas } from '@react-three/fiber'
import type { AnimationState, CAMERA_PRESETS } from '@renderer/components/AIOffice'
import { Avatar, CameraController, OfficeRoom, PostProcessing, VRMAvatar } from '@renderer/components/AIOffice'
import type { HealthAwarenessResult } from '@renderer/components/AIOffice'
import { cn } from '@renderer/utils'
import { MonitorSmartphone } from 'lucide-react'
import { Button } from '@cherrystudio/ui'
import type { PerformanceContextValue } from '../AIOfficePage'
import { LoadingSkeleton } from './LoadingSkeleton'
import { WebGLContextLossHelper } from './WebGLContextLossHelper'
import { WebGLErrorBoundary } from './WebGLErrorBoundary'
import { ScreenshotHelper } from './ScreenshotHelper'
import { FPSTracker } from './FPSTracker'
import { PerformanceContext } from '../AIOfficePage'
import { useMemo } from 'react'
import * as THREE from 'three'
import { useTranslation } from 'react-i18next'

type AvatarStyle = 'realistic' | 'cartoon' | 'q'
type AvatarMode = 'builtin' | 'vrm'
type CameraPresetKey = keyof typeof CAMERA_PRESETS

/**
 * Default VRM model URL.
 * Primary: jsDelivr CDN mirror of the three-vrm sample model (VRM 1.0).
 * Fallback: local public directory — served at /vrm/avatar.vrm by the dev server.
 */
const DEFAULT_VRM_MODEL_URL = import.meta.env.DEV ? '/vrm/avatar.vrm' : '/vrm/avatar.vrm'

interface OfficeSceneProps {
  // Scene state
  sceneReady: boolean
  contextLost: boolean
  webglSupported: boolean
  isDark: boolean
  // Avatar
  animationState: AnimationState
  avatarStyle: AvatarStyle
  avatarMode: AvatarMode
  chatAvatarState: 'idle' | 'talking' | 'thinking'
  isStreaming: boolean
  lastEmotionText: string
  healthAwareness: HealthAwarenessResult
  // Camera
  cameraPreset: CameraPresetKey
  autoRotate: boolean
  // Performance
  effectiveShadows: boolean
  effectiveDpr: number | [number, number]
  effectivePPQuality: string
  perfContextValue: PerformanceContextValue
  stateMachine: InstanceType<typeof import('@renderer/components/AIOffice').AvatarStateMachine>
  // Callbacks
  onSceneCreated: () => void
  onContextLost: () => void
  onContextRestored: () => void
  onGlReady: (gl: THREE.WebGLRenderer) => void
  onFpsReport: (fps: number) => void
}

export function OfficeScene({
  sceneReady,
  contextLost,
  webglSupported,
  isDark,
  animationState,
  avatarStyle,
  avatarMode,
  chatAvatarState,
  isStreaming,
  lastEmotionText,
  healthAwareness,
  cameraPreset,
  autoRotate,
  effectiveShadows,
  effectiveDpr,
  effectivePPQuality,
  perfContextValue,
  stateMachine,
  onSceneCreated,
  onContextLost,
  onContextRestored,
  onGlReady,
  onFpsReport
}: OfficeSceneProps) {
  const { t } = useTranslation()

  const webglFallback = (
    <div className="flex h-full w-full items-center justify-center">
      <div className="flex flex-col items-center gap-3 rounded-lg bg-black/70 px-8 py-6">
        <MonitorSmartphone className="size-8 text-white/60" />
        <p className="text-sm text-white">
          {t('ai_office.webgl.unavailable', 'WebGL 不可用，请使用支持 WebGL 的浏览器')}
        </p>
      </div>
    </div>
  )

  return (
    <>
      {/* Loading skeleton — fades out when scene is ready */}
      {!sceneReady && <LoadingSkeleton />}

      <div
        className={cn('h-full w-full transition-opacity duration-500', sceneReady ? 'opacity-100' : 'opacity-0')}
        role="img"
        aria-label={t('ai_office.scene.3d', 'AI 办公室 3D 场景')}>
        {webglSupported ? (
          <WebGLErrorBoundary fallback={webglFallback}>
            <PerformanceContext value={perfContextValue}>
              <Canvas
                shadows={effectiveShadows}
                dpr={effectiveDpr}
                camera={useMemo(
                  () => ({ position: [4, 4, 4] as [number, number, number], fov: 50, near: 0.1, far: 100 }),
                  []
                )}
                gl={{
                  antialias: true,
                  toneMapping: THREE.ACESFilmicToneMapping,
                  toneMappingExposure: 1.2,
                  preserveDrawingBuffer: true
                }}
                onCreated={({ gl }) => {
                  gl.shadowMap.enabled = effectiveShadows
                  gl.shadowMap.type = THREE.PCFSoftShadowMap
                  onSceneCreated()
                }}>
                <WebGLContextLossHelper onContextLost={onContextLost} onContextRestored={onContextRestored} />
                <ScreenshotHelper onGlReady={onGlReady} />
                <FPSTracker onFpsReport={onFpsReport} />
                <OfficeRoom />
                {avatarMode === 'builtin' ? (
                  <Avatar animationState={animationState} stateMachine={stateMachine} style={avatarStyle} />
                ) : (
                  <VRMAvatar
                    modelUrl={DEFAULT_VRM_MODEL_URL}
                    animationState={
                      healthAwareness.shouldAlert && healthAwareness.animationOverride && !isStreaming
                        ? healthAwareness.animationOverride
                        : isStreaming
                          ? chatAvatarState
                          : animationState === 'working'
                            ? 'thinking'
                            : animationState === 'resting'
                              ? 'idle'
                              : animationState
                    }
                    emotionText={lastEmotionText}
                    healthAwareness={healthAwareness.shouldAlert ? healthAwareness : null}
                  />
                )}
                <CameraController preset={cameraPreset} autoRotate={autoRotate} animationState={animationState} />
                <PostProcessing quality={effectivePPQuality} />
              </Canvas>
            </PerformanceContext>
          </WebGLErrorBoundary>
        ) : (
          webglFallback
        )}
      </div>

      {/* WebGL context lost overlay */}
      {contextLost && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/80">
          <div className="flex flex-col items-center gap-4 rounded-lg bg-black/70 px-8 py-6">
            <MonitorSmartphone className="size-10 text-white/60" />
            <p className="text-center text-sm text-white">
              {t('ai_office.webgl.context_lost', 'GPU 上下文丢失，正在尝试恢复…')}
            </p>
            <Button
              size="sm"
              onClick={() => window.location.reload()}
              aria-label={t('ai_office.webgl.reload', '重新加载')}>
              {t('ai_office.webgl.reload', '重新加载')}
            </Button>
          </div>
        </div>
      )}
    </>
  )
}
