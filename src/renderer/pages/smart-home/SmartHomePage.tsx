import { useSmartHome } from '@renderer/hooks/useSmartHome'
import { useTranslation } from 'react-i18next'
import { DeviceCard } from './components/DeviceCard'
import { LingLongChat } from './components/LingLongChat'

export default function SmartHomePage() {
  const { t } = useTranslation()
  const { devices, chatHistory, loading, fetchDevices, controlDevice, sendChatMessage } = useSmartHome({
    autoRefreshMs: 30000
  })

  const handleToggle = async (deviceId: string) => {
    const device = devices.find((d) => d.id === deviceId)
    if (!device) return
    const newState = device.state === 'on' ? 'off' : 'on'
    await controlDevice(deviceId, { action: newState })
    await fetchDevices()
  }

  const handleSendMessage = async (message: string) => {
    await sendChatMessage(message)
  }

  return (
    <div className="flex h-full flex-col gap-4 overflow-y-auto p-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">{t('smart_home.title', { defaultValue: '🏠 智能家居' })}</h2>
        <button
          type="button"
          onClick={fetchDevices}
          disabled={loading}
          className="rounded-lg border px-3 py-1.5 text-xs transition-colors hover:bg-muted disabled:opacity-50">
          {t('smart_home.refresh', { defaultValue: '🔄 刷新设备' })}
        </button>
      </div>

      {/* Device Grid */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {devices.length === 0 && !loading && (
          <div className="col-span-full flex h-32 items-center justify-center rounded-xl border text-sm text-muted-foreground">
            {t('smart_home.no_devices', {
              defaultValue: '暂无设备。请确保 Home Hub API 运行中（localhost:3001）'
            })}
          </div>
        )}
        {devices.map((device) => (
          <DeviceCard
            key={device.id}
            id={device.id}
            name={device.name}
            type={device.type}
            state={device.state}
            onToggle={handleToggle}
          />
        ))}
      </div>

      {/* LingLong Chat */}
      <LingLongChat onSendMessage={handleSendMessage} messages={chatHistory} isLoading={loading} />
    </div>
  )
}
