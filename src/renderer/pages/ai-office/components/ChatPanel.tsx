import { Button, Input } from '@cherrystudio/ui'
import { VoiceControl } from '@renderer/components/AIOffice/VoiceControl'
import { cn } from '@renderer/utils'
import { Send } from 'lucide-react'
import type { RefObject } from 'react'
import { useTranslation } from 'react-i18next'

interface ChatMessage {
  id: string
  role: 'user' | 'assistant' | 'system'
  content: string
}

interface ChatPanelProps {
  chatExpanded: boolean
  onToggleExpand: () => void
  chatMessages: ChatMessage[]
  chatInput: string
  onChatInputChange: (value: string) => void
  isStreaming: boolean
  onSendMessage: () => void
  onVoiceTranscript: (text: string) => void
  lastVoiceMessage: string
  isDark: boolean
  chatListRef: RefObject<HTMLDivElement>
}

export function ChatPanel({
  chatExpanded,
  onToggleExpand,
  chatMessages,
  chatInput,
  onChatInputChange,
  isStreaming,
  onSendMessage,
  onVoiceTranscript,
  lastVoiceMessage,
  isDark,
  chatListRef
}: ChatPanelProps) {
  const { t } = useTranslation()

  return (
    <div
      className={cn(
        'flex flex-col border-t transition-all duration-300',
        isDark ? 'border-white/10 bg-[#1a1a2e]/95' : 'border-black/10 bg-white/95',
        chatExpanded ? 'h-72' : 'h-12'
      )}>
      {/* Toggle bar */}
      <button
        type="button"
        className={cn(
          'flex h-12 shrink-0 cursor-pointer items-center justify-between px-4',
          isDark ? 'hover:bg-white/5' : 'hover:bg-black/5'
        )}
        onClick={onToggleExpand}>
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

      {/* Expanded chat content */}
      {chatExpanded && (
        <div className="flex min-h-0 flex-1 flex-col px-4 pb-3">
          {/* Messages list */}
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

          {/* Input area */}
          <div className="mt-2 flex items-center gap-2">
            <Input
              value={chatInput}
              onChange={(e) => onChatInputChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  onSendMessage()
                }
              }}
              placeholder={t('ai_office.chat.placeholder', '输入消息...')}
              disabled={isStreaming}
              className="flex-1"
            />
            <VoiceControl
              onTranscript={onVoiceTranscript}
              isStreaming={isStreaming}
              lastAssistantMessage={lastVoiceMessage}
              disabled={isStreaming}
            />
            <Button
              variant="default"
              size="sm"
              onClick={onSendMessage}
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
