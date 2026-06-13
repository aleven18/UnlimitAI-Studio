import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

interface ServiceStatus {
  name: string
  url: string
  status: 'online' | 'offline' | 'checking'
  latency?: number
}

const BACKEND_SERVICES: ServiceStatus[] = [
  { name: 'Health API', url: 'http://localhost:8100/health', status: 'checking' },
  { name: 'Home Hub API', url: 'http://localhost:3001/health', status: 'checking' },
  { name: 'PostgreSQL', url: 'http://localhost:5432', status: 'checking' },
  { name: 'Redis', url: 'http://localhost:6379', status: 'checking' },
  { name: 'Ollama', url: 'http://localhost:11434/api/tags', status: 'checking' }
]

export function BackendStatusPanel() {
  const { t } = useTranslation()
  const [services, setServices] = useState<ServiceStatus[]>(BACKEND_SERVICES)

  const checkServices = async () => {
    const results = await Promise.allSettled(
      BACKEND_SERVICES.map(async (svc) => {
        const start = Date.now()
        try {
          const controller = new AbortController()
          const timeout = setTimeout(() => controller.abort(), 3000)
          const res = await fetch(svc.url, { signal: controller.signal })
          clearTimeout(timeout)
          return { ...svc, status: res.ok ? 'online' : 'offline', latency: Date.now() - start }
        } catch {
          return { ...svc, status: 'offline', latency: Date.now() - start }
        }
      })
    )

    setServices(
      results.map((r, i) => (r.status === 'fulfilled' ? r.value : { ...BACKEND_SERVICES[i], status: 'offline' }))
    )
  }

  useEffect(() => {
    checkServices()
    const interval = setInterval(checkServices, 30000)
    return () => clearInterval(interval)
  }, [])

  const onlineCount = services.filter((s) => s.status === 'online').length

  return (
    <div className="rounded-xl border bg-background p-4">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-sm font-semibold">{t('settings.backend.title', { defaultValue: '🔧 后端服务状态' })}</h3>
        <span className="text-xs text-muted-foreground">
          {onlineCount}/{services.length} {t('settings.backend.online', { defaultValue: '在线' })}
        </span>
      </div>

      <div className="flex flex-col gap-2">
        {services.map((svc) => (
          <div key={svc.name} className="flex items-center justify-between rounded-lg border px-3 py-2">
            <div className="flex items-center gap-2">
              <div
                className={`h-2 w-2 rounded-full ${
                  svc.status === 'online' ? 'bg-green-500' : svc.status === 'offline' ? 'bg-red-500' : 'bg-yellow-500'
                }`}
              />
              <span className="text-sm">{svc.name}</span>
            </div>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              {svc.latency && <span>{svc.latency}ms</span>}
              <span>{svc.status === 'online' ? '✅' : svc.status === 'offline' ? '❌' : '⏳'}</span>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-3 rounded-lg bg-muted/30 p-3 text-xs text-muted-foreground">
        {t('settings.backend.docker_hint', {
          defaultValue: '💡 启动后端服务：cd ~/Projects/ai-smart-home-deploy && docker compose up -d'
        })}
      </div>
    </div>
  )
}
