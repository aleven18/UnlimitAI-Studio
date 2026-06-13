import { Button, Tooltip } from '@cherrystudio/ui'
import { cn } from '@renderer/utils'
import { getLocalSTT } from '@renderer/services/LocalSTTService'
import { getLocalTTS } from '@renderer/services/LocalTTSService'
import { loggerService } from '@logger'
import { Mic, MicOff, Volume2 } from 'lucide-react'
import type { FC } from 'react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

const logger = loggerService.withContext('VoiceControl')

// ─── Types ─────────────────────────────────────────────────────────

/** Voice states displayed to the user. */
type VoiceStatus = 'idle' | 'recording' | 'recognizing' | 'playing'

export interface VoiceControlProps {
  /** Called when STT produces a final transcript — the parent sends it as a chat message. */
  onTranscript: (text: string) => void
  /** Called when TTS finishes speaking the AI response. */
  onTTSEnd?: () => void
  /** Whether the AI is currently streaming a response. */
  isStreaming?: boolean
  /** The last complete AI response text to be read aloud via TTS. */
  lastAssistantMessage?: string
  /** Whether the control is disabled entirely. */
  disabled?: boolean
}

// ─── Component ─────────────────────────────────────────────────────

/**
 * VoiceControl — a floating microphone button for voice interaction.
 *
 * Flow: Click → Start recording → STT → Auto-send → AI reply → TTS playback.
 */
export const VoiceControl: FC<VoiceControlProps> = ({
  onTranscript,
  onTTSEnd,
  isStreaming = false,
  lastAssistantMessage,
  disabled = false
}) => {
  const { t } = useTranslation()
  const [status, setStatus] = useState<VoiceStatus>('idle')
  const statusRef = useRef<VoiceStatus>(status)
  useEffect(() => {
    statusRef.current = status
  }, [status])

  const sttRef = useRef(getLocalSTT())
  const ttsRef = useRef(getLocalTTS())

  // Track the last message we already spoke to avoid repeating
  const lastSpokenRef = useRef<string>('')

  // ─── TTS: speak the last assistant message when streaming ends ──
  useEffect(() => {
    if (!lastAssistantMessage || isStreaming) return
    if (lastAssistantMessage === lastSpokenRef.current) return

    // Only auto-speak if we were the ones who triggered the voice interaction
    // (i.e. status is still in the voice pipeline)
    if (status !== 'recognizing' && status !== 'idle') return
    if (status === 'idle' && lastSpokenRef.current) return

    const speak = async () => {
      setStatus('playing')
      try {
        await ttsRef.current.speak(lastAssistantMessage, { lang: 'zh-CN' })
      } catch {
        // TTS failed — ignore silently (remote TTS can be used as fallback)
      } finally {
        lastSpokenRef.current = lastAssistantMessage
        setStatus('idle')
        onTTSEnd?.()
      }
    }
    speak()
  }, [lastAssistantMessage, isStreaming, status, onTTSEnd])

  // ─── Cleanup on unmount ─────────────────────────────────────────
  useEffect(() => {
    return () => {
      sttRef.current.stop()
      ttsRef.current.stop()
    }
  }, [])

  // ─── Toggle recording ───────────────────────────────────────────
  const handleToggle = useCallback(() => {
    const stt = sttRef.current

    if (stt.isListening) {
      // Stop recording — STT will finalize
      stt.stop()
      return
    }

    // Start fresh
    stt.onResult((text, isFinal) => {
      if (isFinal) {
        setStatus('recognizing')
        stt.stop()
        onTranscript(text)
        // Status will transition when AI response comes back
        setStatus('idle')
      }
    })

    stt.onError((error) => {
      logger.warn('STT error:', error)
      setStatus('idle')
    })

    stt.onEnd(() => {
      if (statusRef.current === 'recording') {
        setStatus('idle')
      }
    })

    setStatus('recording')
    stt.start('zh-CN')
  }, [onTranscript, status])

  // ─── Stop TTS ───────────────────────────────────────────────────
  const handleStopTTS = useCallback(() => {
    ttsRef.current.stop()
    setStatus('idle')
  }, [])

  // ─── Icon & tooltip based on state ──────────────────────────────
  const icon =
    status === 'playing' ? (
      <Volume2 className="size-4" />
    ) : status === 'recording' || status === 'recognizing' ? (
      <Mic className="size-4" />
    ) : (
      <MicOff className="size-4" />
    )

  const tooltipText =
    status === 'idle'
      ? t('aiOffice.voice.idle', '语音输入')
      : status === 'recording'
        ? t('aiOffice.voice.recording', '正在录音...点击停止')
        : status === 'recognizing'
          ? t('aiOffice.voice.recognizing', '识别中...')
          : t('aiOffice.voice.playing', '正在播放...点击停止')

  const isActive = status !== 'idle'

  return (
    <Tooltip content={tooltipText}>
      <Button
        variant={isActive ? 'default' : 'outline'}
        size="icon-sm"
        onClick={isActive && status === 'playing' ? handleStopTTS : handleToggle}
        disabled={disabled || isStreaming}
        className={cn('rounded-full', status === 'recording' && 'animate-pulse bg-red-500 text-white hover:bg-red-600')}
        aria-label={tooltipText}>
        {icon}
      </Button>
    </Tooltip>
  )
}

export default VoiceControl
