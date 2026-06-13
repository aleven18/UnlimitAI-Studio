import { Button } from '@cherrystudio/ui'
import { Canvas, useThree } from '@react-three/fiber'
import type { AnimationState, CAMERA_PRESETS } from '@renderer/components/AIOffice'
import {
  Avatar,
  AvatarStateMachine,
  CameraController,
  HealthPanel,
  NutritionPanel,
  OfficeRoom,
  PostProcessing,
  SmartHomePanel,
  VRMAvatar,
  useHealthMonitoring
} from '@renderer/components/AIOffice'
import { Navbar, NavbarCenter } from '@renderer/components/app/Navbar'
import { useTheme } from '@renderer/context/ThemeProvider'
import { useNavbarPosition } from '@renderer/hooks/useNavbar'
import { fetchChatCompletion } from '@renderer/services/ApiService'
import { getDefaultAssistant, getDefaultModel } from '@renderer/services/AssistantService'
import { homeAssistantService } from '@renderer/services/HomeAssistantService'
import { type Chunk, ChunkType } from '@renderer/types/chunk'
import { cn } from '@renderer/utils'
import { MonitorSmartphone } from 'lucide-react'
import { motion } from 'motion/react'
import { createContext, use, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import * as THREE from 'three'
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js'
import { loggerService } from '@logger'

const logger = loggerService.withContext('AIOffice')

import { FPSTracker } from './components/FPSTracker'
import { LoadingSkeleton } from './components/LoadingSkeleton'
import { ScreenshotHelper } from './components/ScreenshotHelper'
import { useReducedMotion } from './components/useReducedMotion'
import { WebGLContextLossHelper } from './components/WebGLContextLossHelper'
import { WebGLErrorBoundary } from './components/WebGLErrorBoundary'
import { ChatPanel } from './components/ChatPanel'
import { OverlayControls } from './components/OverlayControls'
import { describeCommand, parseDeviceCommand } from '@renderer/components/AIOffice/aiDeviceControl'
import type { PerformanceLevel } from './useAdaptivePerformance'
import useAdaptivePerformance from './useAdaptivePerformance'

/** Context for passing performance degradation state to child 3D components */
interface PerformanceContextValue {
  level: PerformanceLevel
  shadowsEnabled: boolean
  particleScale: number
  shadowMapSize: number
  /** True when user OS preference is prefers-reduced-motion: reduce */
  reducedMotion: boolean
}
const PerformanceContext = createContext<PerformanceContextValue>({
  level: 'high',
  shadowsEnabled: true,
  particleScale: 1,
  shadowMapSize: 2048,
  reducedMotion: false
})

/** Hook for child 3D components to read performance degradation state */
export function usePerformanceLevel(): PerformanceContextValue {
  return use(PerformanceContext)
}

/** Camera preset keys in cycle order for F key */
const CAMERA_PRESET_CYCLE: CameraPresetKey[] = ['overview', 'front-close', 'side-profile', 'over-shoulder', 'low-angle']

type AvatarStyle = 'realistic' | 'cartoon' | 'q'
type AvatarMode = 'builtin' | 'vrm'
type CameraPresetKey = keyof typeof CAMERA_PRESETS

/** Chat message type for the AI Office chat panel */
interface ChatMessage {
  id: string
  role: 'user' | 'assistant' | 'system'
  content: string
}

/**
 * Default VRM model URL.
 * Primary: jsDelivr CDN mirror of the three-vrm sample model (VRM 1.0).
 * Fallback: local public directory — served at /vrm/avatar.vrm by the dev server.
 */
const DEFAULT_VRM_MODEL_URL = import.meta.env.DEV ? '/vrm/avatar.vrm' : '/vrm/avatar.vrm'

/** Detects WebGL2 (fallback to WebGL1) support at mount time */
function useWebGLSupport(): boolean {
  const [supported] = useState(() => {
    try {
      const canvas = document.createElement('canvas')
      return !!(canvas.getContext('webgl2') || canvas.getContext('webgl'))
    } catch {
      return false
    }
  })
  return supported
}

/** Loads an HDR environment map and applies it to the scene (safe — no R3F crashes) */
function HDRIEnvironment({ isDark }: { isDark: boolean }) {
  const { gl, scene } = useThree()
  const envMapRef = useRef<THREE.Texture | null>(null)

  useEffect(() => {
    const loader = new RGBELoader()
    const url = isDark ? '/textures/office_night.hdr' : '/textures/office.hdr'
    loader.load(
      url,
      (texture: THREE.Texture) => {
        texture.mapping = THREE.EquirectangularReflectionMapping
        if (envMapRef.current) envMapRef.current.dispose()
        envMapRef.current = texture
        scene.environment = texture
      },
      undefined,
      () => {
        // HDRI load failed — silently keep the procedural envMap fallback
      }
    )
    return () => {
      if (envMapRef.current) {
        envMapRef.current.dispose()
        envMapRef.current = null
      }
      scene.environment = null
    }
  }, [gl, scene, isDark])

  return null
}

/**
 * Preset VRM models shipped with the app.
 * The `avatar.vrm` in public/vrm/ is the default.
 */
const PRESET_VRM_MODELS = [
  { id: 'default', label: 'Default', path: '/vrm/avatar.vrm' },
  { id: 'avatar-b', label: 'Avatar B', path: '/vrm/AvatarSample_B.vrm' },
  { id: 'mimic', label: 'MIMIC', path: '/vrm/MIMIC_default.vrm' },
  { id: 'hikkyc2', label: 'Hikky C2', path: '/vrm/hikkyc2.vrm' }
] as const

type VrmModelEntry = { id: string; label: string; path: string }

/** AI Office page: 3D virtual office with an animated AI avatar,
 * cinematic camera system, and post-processing effects.
 */
export default function AIOfficePage() {
  const { t } = useTranslation()
  const { isTopNavbar } = useNavbarPosition()
  const { theme } = useTheme()
  const isDark = theme === 'dark'

  const [animationState, setAnimationState] = useState<AnimationState>('idle')
  const [avatarStyle, setAvatarStyle] = useState<AvatarStyle>('cartoon')
  const [avatarMode, setAvatarMode] = useState<AvatarMode>('builtin')
  const stateMachineRef = useRef<AvatarStateMachine>(new AvatarStateMachine())

  // VRM model selection
  const [customVrmModels, setCustomVrmModels] = useState<VrmModelEntry[]>([])
  const allVrmModels = useMemo<VrmModelEntry[]>(() => [...PRESET_VRM_MODELS, ...customVrmModels], [customVrmModels])
  const [selectedVrmModelId, setSelectedVrmModelId] = useState<string>('default')
  const vrmModelUrl = useMemo(() => {
    const found = allVrmModels.find((m) => m.id === selectedVrmModelId)
    return found?.path ?? DEFAULT_VRM_MODEL_URL
  }, [allVrmModels, selectedVrmModelId])

  /** Import a VRM file via the system file dialog */
  const handleImportVrm = useCallback(async () => {
    try {
      const result = await window.api.file.open({
        title: 'Import VRM Model',
        properties: ['openFile'],
        filters: [{ name: 'VRM Model', extensions: ['vrm'] }]
      })
      if (!result || Array.isArray(result) ? !(result as string[])?.length : !result) return
      const filePaths = Array.isArray(result) ? result : [result as string]
      const filePath = filePaths[0]
      if (!filePath) return
      // Create a blob URL for the local file
      const fileData = await window.api.file.get(filePath)
      if (!fileData) return
      const blob = new Blob([fileData as unknown], { type: 'application/octet-stream' })
      const blobUrl = URL.createObjectURL(blob)
      const fileName = filePath.split('/').pop()?.replace('.vrm', '') ?? 'Custom'
      const id = `custom-${Date.now()}`
      setCustomVrmModels((prev) => [...prev, { id, label: fileName, path: blobUrl }])
      setSelectedVrmModelId(id)
    } catch {
      // User cancelled or error — silently ignore
    }
  }, [])

  // Chat panel state
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([])
  const [chatInput, setChatInput] = useState('')
  const [isStreaming, setIsStreaming] = useState(false)
  const [chatExpanded, setChatExpanded] = useState(false)
  const [chatAvatarState, setChatAvatarState] = useState<'idle' | 'talking' | 'thinking'>('idle')
  const abortControllerRef = useRef<AbortController | null>(null)
  const chatListRef = useRef<HTMLDivElement>(null)

  // Voice control: track last assistant message for TTS
  const lastAssistantMsgRef = useRef<string>('')
  const voiceTriggeredRef = useRef(false)
  // Fix #3: state-based last assistant message so VoiceControl re-renders
  const [lastVoiceMessage, setLastVoiceMessage] = useState('')
  // Fix #1: track emotion text for VRMAvatar
  const [lastEmotionText, setLastEmotionText] = useState('')

  // Health panel state
  const [healthPanelVisible, setHealthPanelVisible] = useState(false)

  // Health monitoring (awareness → avatar expression + alerts)
  const { awareness: healthAwareness, healthData } = useHealthMonitoring()

  // Smart Home panel state
  const [smartHomePanelVisible, setSmartHomePanelVisible] = useState(false)

  // Nutrition panel state
  const [nutritionPanelVisible, setNutritionPanelVisible] = useState(false)

  // Fix #4: Panel mutual exclusion — opening one closes the others
  const togglePanel = useCallback((panel: 'health' | 'smartHome' | 'nutrition') => {
    switch (panel) {
      case 'health':
        setHealthPanelVisible((prev) => {
          if (!prev) {
            setSmartHomePanelVisible(false)
            setNutritionPanelVisible(false)
          }
          return !prev
        })
        break
      case 'smartHome':
        setSmartHomePanelVisible((prev) => {
          if (!prev) {
            setHealthPanelVisible(false)
            setNutritionPanelVisible(false)
          }
          return !prev
        })
        break
      case 'nutrition':
        setNutritionPanelVisible((prev) => {
          if (!prev) {
            setHealthPanelVisible(false)
            setSmartHomePanelVisible(false)
          }
          return !prev
        })
        break
    }
  }, [])

  // Camera / post-processing state
  const [cameraPreset, setCameraPreset] = useState<CameraPresetKey>('overview')
  const [autoRotate, setAutoRotate] = useState(false)
  const [postProcessingEnabled, setPostProcessingEnabled] = useState(true)

  // Loading state — shows skeleton until Canvas fires onCreated
  const [sceneReady, setSceneReady] = useState(false)

  // WebGL context loss state
  const [contextLost, setContextLost] = useState(false)

  // FPS tracking & adaptive performance
  // Store fps + tick so every report triggers a re-render (even same fps value),
  // which is required for useAdaptivePerformance to track time progression.
  const [fpsReport, setFpsReport] = useState({ fps: 0, tick: 0 })
  const performanceLevel = useAdaptivePerformance(fpsReport.fps)

  // prefers-reduced-motion — respects OS accessibility setting
  const reducedMotion = useReducedMotion()

  // Derived from performanceLevel
  const effectiveDpr = performanceLevel === 'low' ? 1 : ([1, 2] as [number, number])
  // Map performanceLevel + user toggle to PostProcessing quality grade
  const effectivePPQuality = !postProcessingEnabled
    ? 'off'
    : performanceLevel === 'high'
      ? 'high'
      : performanceLevel === 'medium'
        ? 'medium'
        : 'low'
  const effectiveShadows = performanceLevel !== 'low'
  const effectiveShadowMapSize = performanceLevel === 'low' ? 512 : performanceLevel === 'medium' ? 1024 : 2048

  // Performance context value for child components
  const perfContextValue = useMemo<PerformanceContextValue>(
    () => ({
      level: performanceLevel,
      shadowsEnabled: effectiveShadows,
      particleScale: performanceLevel === 'low' ? 0 : performanceLevel === 'medium' ? 0.5 : 1,
      shadowMapSize: effectiveShadowMapSize,
      reducedMotion
    }),
    [performanceLevel, effectiveShadows, effectiveShadowMapSize, reducedMotion]
  )

  // GL ref for screenshots
  const glRef = useRef<THREE.WebGLRenderer | null>(null)

  // WebGL support detection
  const webglSupported = useWebGLSupport()

  const handleGlReady = useCallback((gl: THREE.WebGLRenderer) => {
    glRef.current = gl
  }, [])

  const handleSceneCreated = useCallback(() => {
    logger.debug('Canvas onCreated fired — scene should be visible')
    // Short delay to allow first frame render
    requestAnimationFrame(() => {
      setSceneReady(true)
      logger.debug('sceneReady = true')
    })
  }, [])

  // WebGL context loss handlers
  const handleContextLost = useCallback(() => {
    setContextLost(true)
    setSceneReady(false)
  }, [])

  const handleContextRestored = useCallback(() => {
    setContextLost(false)
    // Canvas will re-render; sceneReady set again via onCreated
  }, [])

  // Sync state machine with React state
  const sendEvent = useCallback((event: Parameters<AvatarStateMachine['send']>[0]) => {
    const newState = stateMachineRef.current.send(event)
    setAnimationState(newState)
  }, [])

  // Reset to idle on unmount
  useEffect(() => {
    const sm = stateMachineRef.current
    return () => {
      sm.reset()
    }
  }, [])

  // Debug: catch unhandled errors & Three.js rendering issues
  useEffect(() => {
    const handler = (e: ErrorEvent) => {
      logger.error('Unhandled error:', e.error || e.message)
    }
    const rejectionHandler = (e: PromiseRejectionEvent) => {
      logger.error('Unhandled rejection:', e.reason)
    }
    window.addEventListener('error', handler)
    window.addEventListener('unhandledrejection', rejectionHandler)
    return () => {
      window.removeEventListener('error', handler)
      window.removeEventListener('unhandledrejection', rejectionHandler)
    }
  }, [])

  // FPS callback from FPSTracker (runs inside R3F render loop).
  // Updates dev display; adaptive degradation is handled by useAdaptivePerformance hook.
  const handleFpsReport = useCallback((currentFps: number) => {
    setFpsReport((prev) => ({ fps: currentFps, tick: prev.tick + 1 }))
  }, [])

  // Toast notifications for performance level changes (uses t from closure)
  const prevPerfLevelRef = useRef(performanceLevel)
  useEffect(() => {
    const prev = prevPerfLevelRef.current
    if (prev === performanceLevel) return
    prevPerfLevelRef.current = performanceLevel

    if (performanceLevel === 'high' && prev !== 'high') {
      window.toast?.info(t('ai_office.performance.restored', '性能已恢复'))
    } else if (performanceLevel === 'medium' && prev === 'high') {
      window.toast?.warning(t('ai_office.performance.effects_off', '性能较低，已关闭后处理特效'))
    } else if (performanceLevel === 'low' && prev !== 'low') {
      window.toast?.warning(t('ai_office.performance.dpr_low', '性能过低，已降低分辨率'))
    }
  }, [performanceLevel, t])

  // Screenshot handler
  const handleScreenshot = useCallback(() => {
    if (!glRef.current) return
    const dataUrl = glRef.current.domElement.toDataURL('image/png')
    const link = document.createElement('a')
    link.download = `ai-office-${Date.now()}.png`
    link.href = dataUrl
    link.click()
  }, [])

  // ─── Chat: send message via default provider ───
  const handleSendMessage = useCallback(async () => {
    const text = chatInput.trim()
    if (!text || isStreaming) return

    // ─── Intercept device commands ───
    const deviceCmd = parseDeviceCommand(text)
    if (deviceCmd) {
      const userMsg: ChatMessage = { id: `user-${Date.now()}`, role: 'user', content: text }
      setChatMessages((prev) => [...prev, userMsg])
      setChatInput('')

      // Execute via HA or mock
      try {
        if (homeAssistantService.isConnected) {
          await homeAssistantService.callService(deviceCmd.domain, deviceCmd.service, {
            entity_id: deviceCmd.entity_id,
            ...deviceCmd.data
          })
        }
        const prefix = homeAssistantService.isConnected ? '' : `[${t('aiOffice.chat.simulated', '模拟')}] `
        const confirmMsg: ChatMessage = {
          id: `ha-${Date.now()}`,
          role: 'assistant',
          content: `🏠 ${prefix}${describeCommand(deviceCmd)}`
        }
        setChatMessages((prev) => [...prev, confirmMsg])
      } catch (err) {
        const errMsg: ChatMessage = {
          id: `ha-err-${Date.now()}`,
          role: 'assistant',
          content: `⚠️ ${t('aiOffice.chat.deviceControlFailed', '设备控制失败')}: ${err instanceof Error ? err.message : t('aiOffice.chat.unknownError', '未知错误')}`
        }
        setChatMessages((prev) => [...prev, errMsg])
      }
      return
    }

    const userMsg: ChatMessage = { id: `user-${Date.now()}`, role: 'user', content: text }
    setChatMessages((prev) => [...prev, userMsg])
    setChatInput('')
    setIsStreaming(true)

    // Switch avatar to thinking state
    if (avatarMode === 'vrm') {
      setChatAvatarState('thinking')
    } else {
      sendEvent({ type: 'START_WORKING' })
    }

    // Build a minimal assistant for the call
    const assistant = getDefaultAssistant()
    const model = getDefaultModel()
    if (!model) {
      const errMsg: ChatMessage = {
        id: `err-${Date.now()}`,
        role: 'assistant',
        content: 'No default model configured.'
      }
      setChatMessages((prev) => [...prev, errMsg])
      setIsStreaming(false)
      setChatAvatarState('idle')
      return
    }
    assistant.model = model

    const assistantMsgId = `asst-${Date.now()}`
    let accumulated = ''

    const abortController = new AbortController()
    abortControllerRef.current = abortController

    try {
      await fetchChatCompletion({
        prompt: text,
        assistant,
        requestOptions: { signal: abortController.signal },
        onChunkReceived: (chunk: Chunk) => {
          if (chunk.type === ChunkType.TEXT_DELTA) {
            accumulated += chunk.text
            setChatMessages((prev) => {
              const idx = prev.findIndex((m) => m.id === assistantMsgId)
              if (idx >= 0) {
                const updated = [...prev]
                updated[idx] = { ...updated[idx], content: accumulated }
                return updated
              }
              return [...prev, { id: assistantMsgId, role: 'assistant', content: accumulated }]
            })

            // Fix #1: update emotion text for VRM avatar
            setLastEmotionText(accumulated)

            // Switch to talking on first text
            if (accumulated.length < (chunk.text?.length || 1) + 1) {
              if (avatarMode === 'vrm') {
                setChatAvatarState('talking')
              } else {
                sendEvent({ type: 'START_TALKING' })
              }
            }
          } else if (chunk.type === ChunkType.TEXT_COMPLETE) {
            // Finalize
            if (chunk.text) accumulated = chunk.text
          } else if (chunk.type === ChunkType.ERROR) {
            logger.error('Chat stream error:', chunk.error)
          }
        }
      })
    } catch (err) {
      if (abortController.signal.aborted) return
      logger.error('Chat error:', err as Error)
      if (!accumulated) {
        setChatMessages((prev) => [
          ...prev,
          {
            id: assistantMsgId,
            role: 'assistant',
            content: 'Failed to get response. Please check your model and API key settings.'
          }
        ])
      }
    } finally {
      // Ensure the assistant message exists
      setChatMessages((prev) => {
        const exists = prev.some((m) => m.id === assistantMsgId)
        if (!exists && accumulated) {
          return [...prev, { id: assistantMsgId, role: 'assistant', content: accumulated }]
        }
        return prev
      })
      setIsStreaming(false)
      abortControllerRef.current = null

      // Track last assistant message for voice TTS playback
      if (accumulated) {
        lastAssistantMsgRef.current = accumulated
        // Fix #3: also update state so VoiceControl re-renders
        setLastVoiceMessage(accumulated)
      }

      // Reset avatar to idle
      if (avatarMode === 'vrm') {
        setChatAvatarState('idle')
      } else {
        const currentState = stateMachineRef.current.getState()
        if (currentState !== 'idle') {
          const stopEvent = {
            talking: { type: 'STOP_TALKING' as const },
            working: { type: 'STOP_WORKING' as const },
            resting: { type: 'STOP_RESTING' as const }
          }[currentState]
          if (stopEvent) sendEvent(stopEvent)
        }
      }
    }
  }, [chatInput, isStreaming, avatarMode, sendEvent, t])

  // ─── Voice control: transcript → send message ───
  const handleVoiceTranscript = useCallback(
    (text: string) => {
      const trimmed = text.trim()
      if (!trimmed) return
      setChatInput(trimmed)
      voiceTriggeredRef.current = true
      // Defer send so state updates first
      setTimeout(() => {
        setChatInput('') // will be read by handleSendMessage
        // Directly call the send logic with the transcript text
        void (async () => {
          if (isStreaming) return

          const userMsg: ChatMessage = { id: `user-${Date.now()}`, role: 'user', content: trimmed }
          setChatMessages((prev) => [...prev, userMsg])
          setIsStreaming(true)

          if (avatarMode === 'vrm') {
            setChatAvatarState('thinking')
          } else {
            sendEvent({ type: 'START_WORKING' })
          }

          const assistant = getDefaultAssistant()
          const model = getDefaultModel()
          if (!model) {
            const errMsg: ChatMessage = {
              id: `err-${Date.now()}`,
              role: 'assistant',
              content: 'No default model configured.'
            }
            setChatMessages((prev) => [...prev, errMsg])
            setIsStreaming(false)
            setChatAvatarState('idle')
            return
          }
          assistant.model = model

          const assistantMsgId = `asst-${Date.now()}`
          let accumulated = ''

          const abortController = new AbortController()
          abortControllerRef.current = abortController

          try {
            await fetchChatCompletion({
              prompt: trimmed,
              assistant,
              requestOptions: { signal: abortController.signal },
              onChunkReceived: (chunk: Chunk) => {
                if (chunk.type === ChunkType.TEXT_DELTA) {
                  accumulated += chunk.text
                  setChatMessages((prev) => {
                    const idx = prev.findIndex((m) => m.id === assistantMsgId)
                    if (idx >= 0) {
                      const updated = [...prev]
                      updated[idx] = { ...updated[idx], content: accumulated }
                      return updated
                    }
                    return [...prev, { id: assistantMsgId, role: 'assistant', content: accumulated }]
                  })

                  // Fix #1: update emotion text for VRM avatar
                  setLastEmotionText(accumulated)

                  if (accumulated.length < (chunk.text?.length || 1) + 1) {
                    if (avatarMode === 'vrm') {
                      setChatAvatarState('talking')
                    } else {
                      sendEvent({ type: 'START_TALKING' })
                    }
                  }
                } else if (chunk.type === ChunkType.TEXT_COMPLETE) {
                  if (chunk.text) accumulated = chunk.text
                } else if (chunk.type === ChunkType.ERROR) {
                  logger.error('Voice stream error:', chunk.error)
                }
              }
            })
          } catch (err) {
            if (abortController.signal.aborted) return
            logger.error('Voice chat error:', err as Error)
            if (!accumulated) {
              setChatMessages((prev) => [
                ...prev,
                {
                  id: assistantMsgId,
                  role: 'assistant',
                  content: 'Failed to get response. Please check your model and API key settings.'
                }
              ])
            }
          } finally {
            setChatMessages((prev) => {
              const exists = prev.some((m) => m.id === assistantMsgId)
              if (!exists && accumulated) {
                return [...prev, { id: assistantMsgId, role: 'assistant', content: accumulated }]
              }
              return prev
            })
            setIsStreaming(false)
            abortControllerRef.current = null

            if (accumulated) {
              lastAssistantMsgRef.current = accumulated
              // Fix #3: also update state so VoiceControl re-renders
              setLastVoiceMessage(accumulated)
            }

            if (avatarMode === 'vrm') {
              setChatAvatarState('idle')
            } else {
              const currentState = stateMachineRef.current.getState()
              if (currentState !== 'idle') {
                const stopEvent = {
                  talking: { type: 'STOP_TALKING' as const },
                  working: { type: 'STOP_WORKING' as const },
                  resting: { type: 'STOP_RESTING' as const }
                }[currentState]
                if (stopEvent) sendEvent(stopEvent)
              }
            }
            voiceTriggeredRef.current = false
          }
        })()
      }, 0)
    },
    [isStreaming, avatarMode, sendEvent, t]
  )

  // Auto-scroll chat list to bottom on new messages
  useEffect(() => {
    if (chatListRef.current) {
      chatListRef.current.scrollTop = chatListRef.current.scrollHeight
    }
  }, [chatMessages])

  // Inject health alerts into chat when awareness triggers
  const prevAlertCountRef = useRef(0)
  useEffect(() => {
    if (!healthAwareness.shouldAlert) {
      prevAlertCountRef.current = 0
      return
    }
    const newAlerts = healthAwareness.healthAlerts.slice(prevAlertCountRef.current)
    if (newAlerts.length === 0) return
    prevAlertCountRef.current = healthAwareness.healthAlerts.length

    const systemMsgs: ChatMessage[] = newAlerts.map((alert, i) => ({
      id: `health-${Date.now()}-${i}`,
      role: 'system' as const,
      content: `🏥 ${alert}`
    }))
    setChatMessages((prev) => [...prev, ...systemMsgs])
  }, [healthAwareness.shouldAlert, healthAwareness.healthAlerts])

  // Cleanup: abort ongoing chat on unmount
  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort()
    }
  }, [])

  // Keyboard shortcuts — only active when page is visible
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore if typing in an input/textarea
      const tag = (e.target as HTMLElement)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return

      switch (e.key) {
        case '1': {
          if (animationState !== 'idle') {
            const stopEvent = {
              talking: { type: 'STOP_TALKING' as const },
              working: { type: 'STOP_WORKING' as const },
              resting: { type: 'STOP_RESTING' as const }
            }[animationState]
            sendEvent(stopEvent)
          }
          break
        }
        case '2':
          sendEvent(animationState === 'talking' ? { type: 'STOP_TALKING' } : { type: 'START_TALKING' })
          break
        case '3':
          sendEvent(animationState === 'working' ? { type: 'STOP_WORKING' } : { type: 'START_WORKING' })
          break
        case '4':
          sendEvent(animationState === 'resting' ? { type: 'STOP_RESTING' } : { type: 'START_RESTING' })
          break
        case 'c':
        case 'C':
          handleScreenshot()
          break
        case 'r':
        case 'R':
          setAutoRotate((prev) => !prev)
          break
        case 'p':
        case 'P':
          setPostProcessingEnabled((prev) => !prev)
          break
        case 'f':
        case 'F': {
          setCameraPreset((prev) => {
            const idx = CAMERA_PRESET_CYCLE.indexOf(prev)
            return CAMERA_PRESET_CYCLE[(idx + 1) % CAMERA_PRESET_CYCLE.length]
          })
          break
        }
        default:
          return
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [animationState, sendEvent, handleScreenshot])

  // WebGL fallback UI (shown when WebGL is unavailable or Canvas errors)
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
    <motion.div
      id="ai-office-page"
      className={cn('flex flex-1 flex-col overflow-hidden', isTopNavbar && 'rounded-tl-[10px] rounded-bl-[10px]')}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3, ease: 'easeInOut' }}>
      {/* Navbar */}
      <Navbar>
        <NavbarCenter style={{ borderRight: 'none' }}>{t('ai_office.title', 'AI 办公室')}</NavbarCenter>
      </Navbar>

      {/* Main content area */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {/* 3D Canvas */}
        <div className="relative flex-1">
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
                      toneMappingExposure: 1.3,
                      preserveDrawingBuffer: true
                    }}
                    onCreated={({ gl }) => {
                      gl.shadowMap.enabled = effectiveShadows
                      gl.shadowMap.type = THREE.PCFSoftShadowMap
                      handleSceneCreated()
                    }}>
                    <WebGLContextLossHelper
                      onContextLost={handleContextLost}
                      onContextRestored={handleContextRestored}
                    />
                    <ScreenshotHelper onGlReady={handleGlReady} />
                    <FPSTracker onFpsReport={handleFpsReport} />
                    <HDRIEnvironment isDark={isDark} />
                    <OfficeRoom />
                    {avatarMode === 'builtin' ? (
                      <Avatar
                        animationState={animationState}
                        stateMachine={stateMachineRef.current}
                        style={avatarStyle}
                      />
                    ) : (
                      <VRMAvatar
                        modelUrl={vrmModelUrl}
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

          <OverlayControls
            sceneReady={sceneReady}
            animationState={animationState}
            sendEvent={sendEvent}
            isDark={isDark}
            cameraPreset={cameraPreset}
            onCameraPresetChange={(val) => setCameraPreset(val)}
            avatarMode={avatarMode}
            onAvatarModeChange={(val) => setAvatarMode(val)}
            avatarStyle={avatarStyle}
            onAvatarStyleChange={(val) => setAvatarStyle(val)}
            vrmModels={allVrmModels}
            selectedVrmModelId={selectedVrmModelId}
            onVrmModelChange={setSelectedVrmModelId}
            onImportVrm={handleImportVrm}
            healthPanelVisible={healthPanelVisible}
            smartHomePanelVisible={smartHomePanelVisible}
            nutritionPanelVisible={nutritionPanelVisible}
            onTogglePanel={togglePanel}
            autoRotate={autoRotate}
            onToggleAutoRotate={() => setAutoRotate(!autoRotate)}
            postProcessingEnabled={postProcessingEnabled}
            onTogglePostProcessing={() => setPostProcessingEnabled(!postProcessingEnabled)}
            onScreenshot={handleScreenshot}
            fpsReport={fpsReport}
            performanceLevel={performanceLevel}
          />

          {/* Health data panel — slides in from right */}
          <HealthPanel visible={healthPanelVisible} onClose={() => setHealthPanelVisible(false)} data={healthData} />

          {/* Smart Home panel — slides in from right */}
          <SmartHomePanel visible={smartHomePanelVisible} onClose={() => setSmartHomePanelVisible(false)} />

          {/* Nutrition panel — slides in from right */}
          <NutritionPanel
            visible={nutritionPanelVisible}
            onClose={() => setNutritionPanelVisible(false)}
            healthData={healthData}
          />

          {/* Keyboard shortcuts hint */}
          {sceneReady && !chatExpanded && (
            <div
              className={cn(
                '-translate-x-1/2 absolute bottom-4 left-1/2 rounded-md px-3 py-1',
                isDark ? 'bg-black/40' : 'bg-white/40 backdrop-blur-sm'
              )}>
              <span className={cn('text-xs', isDark ? 'text-white/40' : 'text-black/30')}>
                {t('ai_office.shortcuts.hint', '快捷键: 1-4 状态 | C 截图 | R 旋转 | P 特效 | F 相机')}
              </span>
            </div>
          )}
        </div>

        {/* ─── Chat Panel (bottom) ─── */}
        <ChatPanel
          chatExpanded={chatExpanded}
          onToggleExpand={() => setChatExpanded((prev) => !prev)}
          chatMessages={chatMessages}
          chatInput={chatInput}
          onChatInputChange={(value) => setChatInput(value)}
          isStreaming={isStreaming}
          onSendMessage={handleSendMessage}
          onVoiceTranscript={handleVoiceTranscript}
          lastVoiceMessage={lastVoiceMessage}
          isDark={isDark}
          chatListRef={chatListRef}
        />
      </div>
    </motion.div>
  )
}
