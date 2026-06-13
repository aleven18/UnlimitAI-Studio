import { Send } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

interface LingLongChatProps {
  onSendMessage: (message: string) => Promise<void>
  messages: Array<{ role: string; content: string; timestamp?: string }>
  isLoading: boolean
}

export function LingLongChat({ onSendMessage, messages, isLoading }: LingLongChatProps) {
  const { t } = useTranslation()
  const [input, setInput] = useState('')

  const handleSend = async () => {
    if (!input.trim() || isLoading) return
    const msg = input.trim()
    setInput('')
    await onSendMessage(msg)
  }

  return (
    <div className="col-span-full flex flex-col rounded-xl border bg-background">
      <h3 className="border-b p-4 text-sm font-semibold">
        {t('smart_home.chat.title', { defaultValue: '🧹 玲珑 · 家庭 AI 助手' })}
      </h3>
      <div className="flex max-h-72 flex-col gap-3 overflow-y-auto p-4">
        {messages.length === 0 && (
          <div className="flex justify-start">
            <div className="max-w-[80%] whitespace-pre-wrap rounded-lg bg-muted px-3 py-2 text-sm">
              {t('smart_home.chat.greeting', {
                defaultValue: '主人好呀～玲珑随时待命呢！有什么需要玲珑帮忙的吗？✨'
              })}
            </div>
          </div>
        )}
        {messages.map((msg, i) => (
          <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div
              className={`max-w-[80%] whitespace-pre-wrap rounded-lg px-3 py-2 text-sm ${
                msg.role === 'user' ? 'bg-primary text-primary-foreground' : 'bg-muted'
              }`}>
              {msg.content}
            </div>
          </div>
        ))}
        {isLoading && (
          <div className="flex justify-start">
            <div className="bg-muted rounded-lg px-3 py-2 text-sm text-muted-foreground">...</div>
          </div>
        )}
      </div>
      <div className="flex gap-2 border-t p-3">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleSend()}
          placeholder={t('smart_home.chat.placeholder', { defaultValue: '和玲珑说话...' })}
          className="flex-1 rounded-lg border bg-background px-3 py-2 text-sm outline-none focus:ring-1 focus:ring-primary"
        />
        <button
          type="button"
          onClick={handleSend}
          disabled={isLoading || !input.trim()}
          className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground disabled:opacity-50">
          <Send size={16} />
        </button>
      </div>
    </div>
  )
}
