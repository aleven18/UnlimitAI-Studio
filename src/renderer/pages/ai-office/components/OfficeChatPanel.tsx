import { Button, Input } from '@cherrystudio/ui'
import { type AvatarStateMachine } from '@renderer/components/AIOffice'
import { VoiceControl } from '@renderer/components/AIOffice/VoiceControl'
import { describeCommand, parseDeviceCommand } from '@renderer/components/AIOffice/aiDeviceControl'
import { fetchChatCompletion } from '@renderer/services/ApiService'
import { getDefaultAssistant, getDefaultModel } from '@renderer/services/AssistantService'
import { homeAssistantService } from '@renderer/services/HomeAssistantService'
import { type Chunk, ChunkType } from '@renderer/types/chunk'
import { cn } from '@renderer/utils'
import { loggerService } from '@logger'

const logger = loggerService.withContext('OfficeChatPanel')
import { Send } from 'lucide-react'
import { type Dispatch, type RefObject, type SetStateAction, useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { type OfficePersona, getPersonaById, OFFICE_PERSONAS } from '../personas'
import { PersonaSelector } from './PersonaSelector'

type AvatarMode = 'builtin' | 'vrm'
interface ChatMessage {
  id: string
  role: 'user' | 'assistant' | 'system'
  content: string
}

interface OfficeChatPanelProps {
  isDark: boolean
  avatarMode: AvatarMode
  sendEvent: (event: Parameters<AvatarStateMachine['send']>[0]) => void
  stateMachine: AvatarStateMachine
  isStreaming: boolean
  setIsStreaming: Dispatch<SetStateAction<boolean>>
  setChatAvatarState: Dispatch<SetStateAction<'idle' | 'talking' | 'thinking'>>
  setLastEmotionText: Dispatch<SetStateAction<string>>
  setLastVoiceMessage: Dispatch<SetStateAction<string>>
  lastVoiceMessage: string
  healthAwareness: { shouldAlert: boolean; healthAlerts: string[] }
  abortControllerRef: RefObject<AbortController | null>
}

export function OfficeChatPanel({
  isDark,
  avatarMode,
  sendEvent,
  stateMachine,
  isStreaming,
  setIsStreaming,
  setChatAvatarState,
  setLastEmotionText,
  setLastVoiceMessage,
  lastVoiceMessage,
  healthAwareness,
  abortControllerRef
}: OfficeChatPanelProps) {
  const { t } = useTranslation()
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([])
  const [chatInput, setChatInput] = useState('')
  const [chatExpanded, setChatExpanded] = useState(false)
  const [activePersona, setActivePersona] = useState<OfficePersona>(OFFICE_PERSONAS[0])
  const chatListRef = useRef<HTMLDivElement>(null)
  const lastAssistantMsgRef = useRef('')
  const voiceTriggeredRef = useRef(false)
  const prevAlertCountRef = useRef(0)

  // ─── Core streaming helper (shared by send + voice transcript) ───
  const streamResponse = useCallback(
    async (text: string) => {
      const assistant = getDefaultAssistant()
      const model = getDefaultModel()
      if (!model) {
        setChatMessages((p) => [
          ...p,
          { id: `err-${Date.now()}`, role: 'assistant' as const, content: 'No default model configured.' }
        ])
        setIsStreaming(false)
        setChatAvatarState('idle')
        return
      }
      assistant.model = model
      // Inject persona system prompt
      if (activePersona.systemPrompt) {
        assistant.settings = {
          ...assistant.settings,
          systemPrompt: activePersona.systemPrompt
        }
      }
      const msgId = `asst-${Date.now()}`
      let acc = ''
      const ctrl = new AbortController()
      abortControllerRef.current = ctrl
      try {
        await fetchChatCompletion({
          prompt: text,
          assistant,
          requestOptions: { signal: ctrl.signal },
          onChunkReceived: (chunk: Chunk) => {
            if (chunk.type === ChunkType.TEXT_DELTA) {
              acc += chunk.text
              setChatMessages((p) => {
                const i = p.findIndex((m) => m.id === msgId)
                if (i >= 0) {
                  const u = [...p]
                  u[i] = { ...u[i], content: acc }
                  return u
                }
                return [...p, { id: msgId, role: 'assistant' as const, content: acc }]
              })
              setLastEmotionText(acc)
              if (acc.length < (chunk.text?.length || 1) + 1) {
                avatarMode === 'vrm' ? setChatAvatarState('talking') : sendEvent({ type: 'START_TALKING' })
              }
            } else if (chunk.type === ChunkType.TEXT_COMPLETE) {
              if (chunk.text) acc = chunk.text
            } else if (chunk.type === ChunkType.ERROR) {
              logger.error('Stream error:', chunk.error)
            }
          }
        })
      } catch (err) {
        if (ctrl.signal.aborted) return
        logger.error('Chat error:', err)
        if (!acc) {
          setChatMessages((p) => [
            ...p,
            {
              id: msgId,
              role: 'assistant' as const,
              content: 'Failed to get response. Please check your model and API key settings.'
            }
          ])
        }
      } finally {
        setChatMessages((p) => {
          if (!p.some((m) => m.id === msgId) && acc)
            return [...p, { id: msgId, role: 'assistant' as const, content: acc }]
          return p
        })
        setIsStreaming(false)
        abortControllerRef.current = null
        if (acc) {
          lastAssistantMsgRef.current = acc
          setLastVoiceMessage(acc)
        }
        if (avatarMode === 'vrm') {
          setChatAvatarState('idle')
        } else {
          const s = stateMachine.getState()
          if (s !== 'idle') {
            const ev = {
              talking: { type: 'STOP_TALKING' as const },
              working: { type: 'STOP_WORKING' as const },
              resting: { type: 'STOP_RESTING' as const }
            }[s]
            if (ev) sendEvent(ev)
          }
        }
      }
    },
    [
      avatarMode,
      sendEvent,
      stateMachine,
      setIsStreaming,
      setChatAvatarState,
      setLastEmotionText,
      setLastVoiceMessage,
      abortControllerRef
    ]
  )

  // ─── Chat: send message via default provider ───
  const handleSendMessage = useCallback(async () => {
    const text = chatInput.trim()
    if (!text || isStreaming) return
    const deviceCmd = parseDeviceCommand(text)
    if (deviceCmd) {
      setChatMessages((p) => [...p, { id: `user-${Date.now()}`, role: 'user', content: text }])
      setChatInput('')
      try {
        if (homeAssistantService.isConnected) {
          await homeAssistantService.callService(deviceCmd.domain, deviceCmd.service, {
            entity_id: deviceCmd.entity_id,
            ...deviceCmd.data
          })
        }
        const prefix = homeAssistantService.isConnected ? '' : `[${t('aiOffice.chat.simulated', '模拟')}] `
        setChatMessages((p) => [
          ...p,
          { id: `ha-${Date.now()}`, role: 'assistant', content: `🏠 ${prefix}${describeCommand(deviceCmd)}` }
        ])
      } catch (err) {
        setChatMessages((p) => [
          ...p,
          {
            id: `ha-err-${Date.now()}`,
            role: 'assistant',
            content: `⚠️ ${t('aiOffice.chat.deviceControlFailed', '设备控制失败')}: ${err instanceof Error ? err.message : t('aiOffice.chat.unknownError', '未知错误')}`
          }
        ])
      }
      return
    }
    setChatMessages((p) => [...p, { id: `user-${Date.now()}`, role: 'user', content: text }])
    setChatInput('')
    setIsStreaming(true)
    avatarMode === 'vrm' ? setChatAvatarState('thinking') : sendEvent({ type: 'START_WORKING' })
    await streamResponse(text)
  }, [chatInput, isStreaming, avatarMode, sendEvent, setChatAvatarState, setIsStreaming, streamResponse, t])

  // ─── Voice control: transcript → send message ───
  const handleVoiceTranscript = useCallback(
    (transcript: string) => {
      const trimmed = transcript.trim()
      if (!trimmed) return
      setChatInput(trimmed)
      voiceTriggeredRef.current = true
      setTimeout(() => {
        setChatInput('')
        void (async () => {
          if (isStreaming) return
          setChatMessages((p) => [...p, { id: `user-${Date.now()}`, role: 'user', content: trimmed }])
          setIsStreaming(true)
          avatarMode === 'vrm' ? setChatAvatarState('thinking') : sendEvent({ type: 'START_WORKING' })
          await streamResponse(trimmed)
          voiceTriggeredRef.current = false
        })()
      }, 0)
    },
    [isStreaming, avatarMode, sendEvent, setChatAvatarState, setIsStreaming, streamResponse]
  )

  // Auto-scroll chat list to bottom on new messages
  useEffect(() => {
    chatListRef.current && (chatListRef.current.scrollTop = chatListRef.current.scrollHeight)
  }, [chatMessages])

  // Inject health alerts into chat when awareness triggers
  useEffect(() => {
    if (!healthAwareness.shouldAlert) {
      prevAlertCountRef.current = 0
      return
    }
    const newAlerts = healthAwareness.healthAlerts.slice(prevAlertCountRef.current)
    if (newAlerts.length === 0) return
    prevAlertCountRef.current = healthAwareness.healthAlerts.length
    setChatMessages((p) => [
      ...p,
      ...newAlerts.map((alert, i) => ({
        id: `health-${Date.now()}-${i}`,
        role: 'system' as const,
        content: `🏥 ${alert}`
      }))
    ])
  }, [healthAwareness.shouldAlert, healthAwareness.healthAlerts])

  // Cleanup: abort ongoing chat on unmount
  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort()
    }
  }, [abortControllerRef])

  return (
    <div
      className={cn(
        'flex flex-col border-t transition-all duration-300',
        isDark ? 'border-white/10 bg-[#1a1a2e]/95' : 'border-black/10 bg-white/95',
        chatExpanded ? 'h-72' : 'h-12'
      )}>
      <button
        type="button"
        className={cn(
          'flex h-12 shrink-0 cursor-pointer items-center justify-between px-4',
          isDark ? 'hover:bg-white/5' : 'hover:bg-black/5'
        )}
        onClick={() => setChatExpanded((p) => !p)}>
        <span className={cn('font-medium text-sm', isDark ? 'text-white/80' : 'text-black/70')}>
          {t('ai_office.chat.title', 'AI 对话')}
        </span>
        <div className="flex items-center gap-2">
          {isStreaming && (
            <span className={cn('text-xs', isDark ? 'text-blue-400' : 'text-blue-600')}>
              {t('ai_office.chat.thinking', '思考中...')}
            </span>
          )}
          <span className={cn('text-xs', isDark ? 'text-white/40' : 'text-black/40')}>{chatExpanded ? '▼' : '▲'}</span>
        </div>
      </button>
      {chatExpanded && (
        <div className="flex min-h-0 flex-1 flex-col px-4 pb-3">
          <div
            ref={chatListRef}
            className={cn('flex-1 overflow-y-auto rounded-md p-2', isDark ? 'bg-black/20' : 'bg-black/5')}>
            {chatMessages.length === 0 && (
              <div className={cn('py-8 text-center text-sm', isDark ? 'text-white/30' : 'text-black/30')}>
                {t('ai_office.chat.empty', '发送消息开始对话')}
              </div>
            )}
            {chatMessages.map((msg) => (
              <div key={msg.id} className={cn('mb-2 flex', msg.role === 'user' ? 'justify-end' : 'justify-start')}>
                <div
                  className={cn(
                    'max-w-[80%] rounded-lg px-3 py-1.5 text-sm',
                    msg.role === 'user'
                      ? isDark
                        ? 'bg-blue-600 text-white'
                        : 'bg-blue-500 text-white'
                      : msg.role === 'system'
                        ? isDark
                          ? 'border border-amber-500/30 bg-amber-900/30 text-amber-300'
                          : 'border border-amber-200 bg-amber-50 text-amber-700'
                        : isDark
                          ? 'bg-white/10 text-white/90'
                          : 'bg-white text-black/80'
                  )}>
                  {msg.content}
                  {msg.role === 'assistant' && isStreaming && msg.id === chatMessages[chatMessages.length - 1]?.id && (
                    <span className="ml-0.5 animate-pulse">▍</span>
                  )}
                </div>
              </div>
            ))}
          </div>
          <div className="mb-1">
            <PersonaSelector
              activePersonaId={activePersona.id}
              onSelect={(persona) => {
                setActivePersona(persona)
                setChatMessages((prev) => [
                  ...prev,
                  {
                    id: `sys-${Date.now()}`,
                    role: 'system' as const,
                    content: `${persona.icon} 已切换到${persona.nameZh}`
                  }
                ])
              }}
            />
          </div>
          <div className="mt-2 flex items-center gap-2">
            <Input
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  handleSendMessage()
                }
              }}
              placeholder={t('ai_office.chat.placeholder', '输入消息...')}
              disabled={isStreaming}
              className="flex-1"
            />
            <VoiceControl
              onTranscript={handleVoiceTranscript}
              isStreaming={isStreaming}
              lastAssistantMessage={lastVoiceMessage}
              disabled={isStreaming}
            />
            <Button
              variant="default"
              size="sm"
              onClick={handleSendMessage}
              loading={isStreaming}
              disabled={!chatInput.trim() || isStreaming}>
              <Send className="size-3" />
              {t('ai_office.chat.send', '发送')}
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
