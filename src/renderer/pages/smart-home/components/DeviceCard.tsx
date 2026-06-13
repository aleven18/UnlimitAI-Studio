import type { DeviceType } from '@shared/home/types'
import { Lightbulb, MonitorSpeaker, Power, Snowflake, Thermometer } from 'lucide-react'
import type React from 'react'

const deviceTypeIcons: Record<DeviceType, React.ReactNode> = {
  light: <Lightbulb size={20} />,
  switch: <Power size={20} />,
  climate: <Thermometer size={20} />,
  sensor: <Snowflake size={20} />,
  binary_sensor: <Snowflake size={20} />,
  media_player: <MonitorSpeaker size={20} />,
  unknown: <Power size={20} />
}

const deviceTypeColors: Record<DeviceType, string> = {
  light: 'text-yellow-500',
  switch: 'text-blue-500',
  climate: 'text-red-500',
  sensor: 'text-green-500',
  binary_sensor: 'text-green-500',
  media_player: 'text-purple-500',
  unknown: 'text-gray-500'
}

interface DeviceCardProps {
  id: string
  name: string
  type: DeviceType
  state: string
  onToggle: (id: string) => void
}

export function DeviceCard({ id, name, type, state, onToggle }: DeviceCardProps) {
  const isOn = state === 'on' || state === 'home' || state === 'playing'
  const icon = deviceTypeIcons[type] || deviceTypeIcons.unknown
  const color = deviceTypeColors[type] || deviceTypeColors.unknown

  return (
    <div
      className={`rounded-xl border p-4 transition-all ${isOn ? 'border-primary/30 bg-primary/5' : 'bg-background'}`}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className={isOn ? color : 'text-muted-foreground'}>{icon}</div>
          <div>
            <div className="text-sm font-medium">{name}</div>
            <div className="text-xs text-muted-foreground">{type}</div>
          </div>
        </div>
        {(type === 'light' || type === 'switch' || type === 'media_player') && (
          <button
            type="button"
            onClick={() => onToggle(id)}
            className={`relative h-6 w-11 rounded-full transition-colors ${isOn ? 'bg-primary' : 'bg-muted'}`}>
            <div
              className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
                isOn ? 'translate-x-5' : 'translate-x-0.5'
              }`}
            />
          </button>
        )}
      </div>
      <div className="mt-2 text-xs text-muted-foreground">
        {isOn ? '🟢 已开启' : '⚪ 已关闭'} · {state}
      </div>
    </div>
  )
}
