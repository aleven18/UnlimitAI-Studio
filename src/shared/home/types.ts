/** Smart Home API shared type definitions */

export type DeviceType = 'light' | 'switch' | 'climate' | 'sensor' | 'binary_sensor' | 'media_player' | 'unknown'

export interface SmartDevice {
  id: string
  name: string
  type: DeviceType
  state: string
  attributes: Record<string, unknown>
  lastChanged: string
  lastUpdated: string
}

export interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
  timestamp: string
}

export interface SmartHomeApiResult<T> {
  success: boolean
  data?: T
  error?: string
}
