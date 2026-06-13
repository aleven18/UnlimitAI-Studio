import { Button, Slider, Switch } from '@cherrystudio/ui'
import { Loader2, X, RefreshCw, ChevronDown, ChevronRight } from 'lucide-react'
import type { FC } from 'react'
import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { homeAssistantService } from '@renderer/services/HomeAssistantService'
import { loggerService } from '@logger'

const logger = loggerService.withContext('SmartHomePanel')

// ─── types ──────────────────────────────────────────────────

type DeviceType = 'light' | 'switch' | 'climate' | 'sensor'

interface MockDevice {
  entity_id: string
  name: string
  type: DeviceType
  state: string
  brightness?: number
  temperature?: number
  current_temperature?: number
}

interface MockRoom {
  id: string
  name: string
  devices: MockDevice[]
}

export interface SmartHomePanelProps {
  visible: boolean
  onClose: () => void
}

// ─── helpers ────────────────────────────────────────────────

/** Map brightness 0-100 (UI) ↔ 0-255 (HA). */
const toHA = (pct: number) => Math.round((pct / 100) * 255)
const toPct = (ha: number) => Math.round((ha / 255) * 100)

// ─── sub-components ─────────────────────────────────────────

const LightControl: FC<{
  device: MockDevice
  onChange: (entityId: string, state: string, brightness?: number) => void
}> = ({ device, onChange }) => {
  const { t } = useTranslation()
  const [on, setOn] = useState(device.state === 'on')
  const [bright, setBright] = useState(toPct(device.brightness ?? 200))
  useEffect(() => {
    setOn(device.state === 'on')
    setBright(toPct(device.brightness ?? 200))
  }, [device.state, device.brightness])

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{ color: on ? 'rgba(255,255,255,0.9)' : 'rgba(255,255,255,0.4)', fontSize: 13 }}>
          {device.name}
        </span>
        <Switch
          checked={on}
          onCheckedChange={(checked) => {
            setOn(checked)
            onChange(device.entity_id, checked ? 'on' : 'off')
          }}
        />
      </div>
      {on && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ color: 'rgba(255,255,255,0.4)', fontSize: 11, width: 28 }}>
            {t('aiOffice.smartHome.brightness', '亮度')}
          </span>
          <Slider
            min={0}
            max={100}
            value={[bright]}
            onValueChange={([val]) => {
              setBright(val)
              onChange(device.entity_id, 'on', toHA(val))
            }}
            className="flex-1"
          />
          <span style={{ color: 'rgba(255,255,255,0.5)', fontSize: 11, width: 32 }}>{bright}%</span>
        </div>
      )}
    </div>
  )
}

const SwitchControl: FC<{
  device: MockDevice
  onChange: (entityId: string, state: string) => void
}> = ({ device, onChange }) => {
  const [on, setOn] = useState(device.state === 'on')
  useEffect(() => {
    setOn(device.state === 'on')
  }, [device.state])

  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
      <span style={{ color: on ? 'rgba(255,255,255,0.9)' : 'rgba(255,255,255,0.4)', fontSize: 13 }}>{device.name}</span>
      <Switch
        checked={on}
        onCheckedChange={(checked) => {
          setOn(checked)
          onChange(device.entity_id, checked ? 'on' : 'off')
        }}
      />
    </div>
  )
}

const ClimateControl: FC<{
  device: MockDevice
  onChange: (entityId: string, temperature: number) => void
}> = ({ device, onChange }) => {
  const { t } = useTranslation()
  const [temp, setTemp] = useState(device.temperature ?? 24)
  useEffect(() => {
    setTemp(device.temperature ?? 24)
  }, [device.temperature])

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{ color: 'rgba(255,255,255,0.9)', fontSize: 13 }}>{device.name}</span>
        <span style={{ color: 'rgba(255,255,255,0.4)', fontSize: 11 }}>
          {t('aiOffice.smartHome.currentTemp', '当前')} {device.current_temperature ?? '--'}°C
        </span>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <span style={{ color: 'rgba(255,255,255,0.4)', fontSize: 11, width: 28 }}>
          {t('aiOffice.smartHome.temperature', '温度')}
        </span>
        <Slider
          min={16}
          max={30}
          value={[temp]}
          onValueChange={([val]) => setTemp(val)}
          onValueCommit={([val]) => onChange(device.entity_id, val)}
          className="flex-1"
        />
        <span style={{ color: 'rgba(255,255,255,0.5)', fontSize: 11, width: 36 }}>{temp}°C</span>
      </div>
    </div>
  )
}

// ─── collapsible room section ───────────────────────────────

const RoomSection: FC<{
  room: MockRoom
  expanded: boolean
  onToggle: () => void
  onDeviceChange: (entityId: string, stateOrTemp: string | number, brightness?: number) => void
}> = ({ room, expanded, onToggle, onDeviceChange }) => (
  <div>
    <button
      type="button"
      onClick={onToggle}
      className="flex w-full items-center gap-2 py-2 text-left"
      style={{ color: 'rgba(255,255,255,0.8)', fontSize: 13, fontWeight: 500 }}>
      {expanded ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}🏠 {room.name}（
      {room.devices.length}）
    </button>
    {expanded && (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, paddingLeft: 8, paddingBottom: 8 }}>
        {room.devices.map((device) => {
          if (device.type === 'light')
            return <LightControl key={device.entity_id} device={device} onChange={onDeviceChange} />
          if (device.type === 'switch')
            return <SwitchControl key={device.entity_id} device={device} onChange={onDeviceChange} />
          if (device.type === 'climate')
            return <ClimateControl key={device.entity_id} device={device} onChange={onDeviceChange} />
          // sensor — read only
          return (
            <div key={device.entity_id} style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'rgba(255,255,255,0.6)', fontSize: 13 }}>{device.name}</span>
              <span style={{ color: 'rgba(255,255,255,0.5)', fontSize: 12 }}>{device.state}</span>
            </div>
          )
        })}
      </div>
    )}
  </div>
)

// ─── panel ──────────────────────────────────────────────────

const SmartHomePanel: FC<SmartHomePanelProps> = ({ visible, onClose }) => {
  const { t } = useTranslation()
  const [rooms, setRooms] = useState<MockRoom[]>([])
  const [selectedRoom, setSelectedRoom] = useState<string>('')
  const [loading, setLoading] = useState(false)

  const connected = homeAssistantService.isConnected

  /** Refresh device states from HA (or reset to mock). */
  const refresh = useCallback(async () => {
    if (!connected) {
      // Use mock data
      const mockRooms = [
        {
          id: 'living_room',
          name: t('aiOffice.smartHome.roomLiving', '客厅'),
          devices: [
            {
              entity_id: 'light.living_room',
              name: t('aiOffice.smartHome.lightLiving', '客厅灯'),
              type: 'light' as DeviceType,
              state: 'on',
              brightness: 80
            },
            {
              entity_id: 'switch.living_room_fan',
              name: t('aiOffice.smartHome.fan', '风扇'),
              type: 'switch' as DeviceType,
              state: 'off'
            },
            {
              entity_id: 'climate.living_room_ac',
              name: t('aiOffice.smartHome.ac', '空调'),
              type: 'climate' as DeviceType,
              state: 'cool',
              temperature: 24,
              current_temperature: 26
            }
          ]
        },
        {
          id: 'bedroom',
          name: t('aiOffice.smartHome.roomBedroom', '卧室'),
          devices: [
            {
              entity_id: 'light.bedroom',
              name: t('aiOffice.smartHome.lightBedroom', '卧室灯'),
              type: 'light' as DeviceType,
              state: 'off',
              brightness: 50
            },
            {
              entity_id: 'switch.bedroom_humidifier',
              name: t('aiOffice.smartHome.humidifier', '加湿器'),
              type: 'switch' as DeviceType,
              state: 'on'
            }
          ]
        },
        {
          id: 'kitchen',
          name: t('aiOffice.smartHome.roomKitchen', '厨房'),
          devices: [
            {
              entity_id: 'light.kitchen',
              name: t('aiOffice.smartHome.lightKitchen', '厨房灯'),
              type: 'light' as DeviceType,
              state: 'on',
              brightness: 100
            }
          ]
        }
      ]
      setRooms(mockRooms)
      setSelectedRoom(mockRooms[0].id)
      return
    }
    setLoading(true)
    try {
      const entities = await homeAssistantService.getStates()
      // Group by room — simple heuristic: first path segment after domain
      const roomMap = new Map<string, MockDevice[]>()
      for (const e of entities) {
        const domain = e.entity_id.split('.')[0]
        if (!['light', 'switch', 'climate', 'sensor'].includes(domain)) continue
        const name = (e.attributes.friendly_name as string) ?? e.entity_id
        // Use the first word as a pseudo-room key, or "default"
        const roomKey = name.split(/\s+/)[0] ?? 'default'
        if (!roomMap.has(roomKey)) roomMap.set(roomKey, [])
        roomMap.get(roomKey)!.push({
          entity_id: e.entity_id,
          name,
          type: domain as DeviceType,
          state: e.state,
          brightness: e.attributes.brightness as number | undefined,
          temperature: e.attributes.temperature as number | undefined,
          current_temperature: e.attributes.current_temperature as number | undefined
        })
      }
      const mapped: MockRoom[] = Array.from(roomMap.entries()).map(([key, devices]) => ({
        id: key,
        name: key,
        devices
      }))
      if (mapped.length > 0) {
        setRooms(mapped)
        setSelectedRoom(mapped[0].id)
      }
    } catch (err) {
      logger.error('refresh failed', err as Error)
    } finally {
      setLoading(false)
    }
  }, [connected, t])

  useEffect(() => {
    if (visible) refresh()
  }, [visible, refresh])

  /** Generic device change handler — calls HA or updates local mock. */
  const handleDeviceChange = useCallback(
    async (entityId: string, stateOrTemp: string | number, brightness?: number) => {
      if (connected) {
        try {
          const domain = entityId.split('.')[0]
          if (typeof stateOrTemp === 'number') {
            if (domain === 'climate') {
              await homeAssistantService.setClimateTemperature(entityId, stateOrTemp)
            } else {
              await homeAssistantService.setLightBrightness(entityId, stateOrTemp)
            }
          } else {
            if (brightness != null) {
              await homeAssistantService.setLightBrightness(entityId, brightness)
            } else if (stateOrTemp === 'on') {
              await homeAssistantService.turnOn(entityId)
            } else {
              await homeAssistantService.turnOff(entityId)
            }
          }
        } catch (err) {
          logger.error('device control failed', err as Error)
        }
      }
      // Optimistically update local state
      setRooms((prev) =>
        prev.map((room) => ({
          ...room,
          devices: room.devices.map((d) => {
            if (d.entity_id !== entityId) return d
            if (typeof stateOrTemp === 'number') {
              return d.type === 'climate' ? { ...d, temperature: stateOrTemp } : { ...d, brightness: stateOrTemp }
            }
            return {
              ...d,
              state: stateOrTemp,
              ...(brightness != null ? { brightness } : {})
            }
          })
        }))
      )
    },
    [connected]
  )

  return (
    <div
      style={{
        position: 'absolute',
        top: 0,
        right: 0,
        bottom: 0,
        width: 400,
        zIndex: 20,
        background: 'rgba(15, 15, 30, 0.92)',
        backdropFilter: 'blur(12px)',
        borderLeft: '1px solid rgba(255, 255, 255, 0.08)',
        transform: visible ? 'translateX(0)' : 'translateX(100%)',
        transition: 'transform 0.3s ease-in-out',
        overflowY: 'auto',
        padding: 16,
        display: 'flex',
        flexDirection: 'column',
        gap: 12
      }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{ color: 'rgba(255,255,255,0.9)', fontSize: 16, fontWeight: 600 }}>
          🏠{' '}
          {connected ? t('aiOffice.smartHome.title', '智能家居') : t('aiOffice.smartHome.titleDemo', '智能家居 (演示)')}
        </span>
        <div style={{ display: 'flex', gap: 4 }}>
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={refresh}
            className="text-white/50 hover:text-white/80"
            disabled={loading}>
            {loading ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />}
          </Button>
          <Button variant="ghost" size="icon-sm" onClick={onClose} className="text-white/50 hover:text-white/80">
            <X className="size-4" />
          </Button>
        </div>
      </div>

      {/* Room list + devices */}
      <div className="rounded-lg border border-white/[0.08] bg-white/[0.04]" style={{ padding: 8 }}>
        {rooms.map((room) => (
          <RoomSection
            key={room.id}
            room={room}
            expanded={selectedRoom === room.id}
            onToggle={() => setSelectedRoom(selectedRoom === room.id ? '' : room.id)}
            onDeviceChange={handleDeviceChange}
          />
        ))}
      </div>

      {/* Connection status */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          color: connected ? 'rgba(82,196,26,0.8)' : 'rgba(255,255,255,0.3)',
          fontSize: 11
        }}>
        <span
          style={{
            width: 6,
            height: 6,
            borderRadius: '50%',
            background: connected ? '#52c41a' : '#666'
          }}
        />
        {connected
          ? t('aiOffice.smartHome.connected', '已连接 Home Assistant')
          : t('aiOffice.smartHome.disconnected', '未连接 — 使用演示数据')}
      </div>
    </div>
  )
}

export default SmartHomePanel
