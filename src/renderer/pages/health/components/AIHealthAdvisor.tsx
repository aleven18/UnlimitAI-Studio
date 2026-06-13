import { useHealthApi } from '@renderer/hooks/useHealthApi'
import { Send } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

interface Message {
  role: 'user' | 'assistant'
  content: string
}

const HEALTH_ADVISOR_PROMPT = `你是 UnlimitAI Studio 的 AI 健康顾问。基于用户的健康数据（步数、心率、睡眠、卡路里消耗），提供个性化的运动建议、营养方案和健康提醒。

请用简洁友好的语气回答，给出具体的可操作建议。如果用户询问超出健康领域的问题，礼貌地引导回健康话题。`

export function AIHealthAdvisor() {
  const { t } = useTranslation()
  const { dashboard, status } = useHealthApi()
  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'assistant',
      content: t('health.advisor.greeting', {
        defaultValue:
          '你好！我是你的 AI 健康顾问 🏥\n\n你可以问我关于运动建议、营养方案、睡眠改善等健康问题。\n\n目前健康数据服务' +
          (status?.status === 'ok' ? '已连接 ✅' : '未连接 ❌（请先启动 Health API 后端）')
      })
    }
  ])
  const [input, setInput] = useState('')
  const [isLoading, setIsLoading] = useState(false)

  const buildHealthContext = () => {
    if (!dashboard) return ''
    return `\n\n[当前健康数据]\n- 今日步数: ${dashboard.steps || 'N/A'}\n- 心率: ${dashboard.heart_rate || 'N/A'} bpm\n- 睡眠: ${dashboard.sleep_hours || 'N/A'} 小时\n- 消耗热量: ${dashboard.calories || 'N/A'} kcal`
  }

  const handleSend = async () => {
    if (!input.trim() || isLoading) return

    const userMessage = input.trim()
    setInput('')
    setMessages((prev) => [...prev, { role: 'user', content: userMessage }])
    setIsLoading(true)

    try {
      // TODO: Integrate with actual AI chat API (useOpenAI or similar)
      // For now, provide a mock response
      const healthContext = buildHealthContext()
      void healthContext // Will be used when AI integration is complete

      // Simulate AI response
      await new Promise((resolve) => setTimeout(resolve, 1000))
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: t('health.advisor.mock_response', {
            defaultValue:
              '感谢你的提问！AI 健康顾问功能正在开发中。\n\n连接 AI 模型后，我将能够基于你的健康数据提供个性化建议。\n\n目前你可以在设置中配置 AI 模型连接。'
          })
        }
      ])
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: t('health.advisor.error', { defaultValue: '抱歉，处理你的请求时出错了。请稍后重试。' })
        }
      ])
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="col-span-full flex flex-col rounded-xl border bg-background">
      <h3 className="border-b p-4 text-sm font-semibold text-foreground">
        {t('health.advisor.title', { defaultValue: 'AI 健康顾问' })}
      </h3>
      <div className="flex max-h-80 flex-col gap-3 overflow-y-auto p-4">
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
          placeholder={t('health.advisor.placeholder', { defaultValue: '输入健康问题...' })}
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
