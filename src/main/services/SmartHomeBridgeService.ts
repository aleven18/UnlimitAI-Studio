import { loggerService } from '@logger'
import { BaseService, Injectable, Phase, ServicePhase } from '@main/core/lifecycle'
import { IpcChannel } from '@shared/IpcChannel'
import type { ChatMessage, SmartDevice, SmartHomeApiResult } from '@shared/home/types'

const logger = loggerService.withContext('SmartHomeBridgeService')

const HOME_API_BASE = 'http://localhost:3001'

/** Allowed endpoint prefix whitelist — only /api/ paths are permitted. */
const ALLOWED_ENDPOINT_PREFIX = '/api/'

/** Validate endpoint to prevent SSRF: must start with /api/ and contain no protocol/domain. */
function validateEndpoint(endpoint: string): string {
  if (!endpoint.startsWith(ALLOWED_ENDPOINT_PREFIX)) {
    throw new Error(`Endpoint "${endpoint}" is not allowed (must start with ${ALLOWED_ENDPOINT_PREFIX})`)
  }
  // Block protocol-relative or absolute URLs that could redirect externally
  if (endpoint.includes('://') || endpoint.startsWith('//')) {
    throw new Error(`Endpoint "${endpoint}" contains invalid protocol reference`)
  }
  return endpoint
}

@Injectable('SmartHomeBridgeService')
@ServicePhase(Phase.WhenReady)
export class SmartHomeBridgeService extends BaseService {
  private async fetchFromApi<T>(endpoint: string, options?: RequestInit): Promise<SmartHomeApiResult<T>> {
    try {
      const safeEndpoint = validateEndpoint(endpoint)
      const url = `${HOME_API_BASE}${safeEndpoint}`
      const response = await fetch(url, { signal: AbortSignal.timeout(5000), ...options })

      if (!response.ok) {
        const errorText = await response.text().catch(() => 'Unknown error')
        logger.error(`Home API ${endpoint} returned ${response.status}: ${errorText}`)
        return { success: false, error: `HTTP ${response.status}: ${errorText}` }
      }

      const data = (await response.json()) as T
      return { success: true, data }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error'
      logger.error(`Home API ${endpoint} failed: ${message}`)
      return { success: false, error: message }
    }
  }

  protected onInit(): void {
    this.registerIpcHandlers()
  }

  private registerIpcHandlers(): void {
    this.ipcHandle(IpcChannel.SmartHome_GetDevices, async (): Promise<SmartHomeApiResult<SmartDevice[]>> => {
      return this.fetchFromApi<SmartDevice[]>('/api/devices')
    })

    this.ipcHandle(
      IpcChannel.SmartHome_GetDeviceStatus,
      async (_event, deviceId: string): Promise<SmartHomeApiResult<SmartDevice>> => {
        return this.fetchFromApi<SmartDevice>(`/api/devices/${deviceId}/status`)
      }
    )

    this.ipcHandle(
      IpcChannel.SmartHome_ControlDevice,
      async (
        _event,
        deviceId: string,
        action: string,
        params?: Record<string, unknown>
      ): Promise<SmartHomeApiResult<unknown>> => {
        return this.fetchFromApi<unknown>(`/api/devices/${deviceId}/control`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action, params })
        })
      }
    )

    this.ipcHandle(
      IpcChannel.SmartHome_Chat,
      async (_event, message: string, context?: Record<string, unknown>): Promise<SmartHomeApiResult<ChatMessage>> => {
        return this.fetchFromApi<ChatMessage>('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ message, context })
        })
      }
    )

    this.ipcHandle(IpcChannel.SmartHome_GetChatHistory, async (): Promise<SmartHomeApiResult<ChatMessage[]>> => {
      return this.fetchFromApi<ChatMessage[]>('/api/chat/history')
    })

    this.ipcHandle(IpcChannel.SmartHome_ClearChatHistory, async (): Promise<SmartHomeApiResult<void>> => {
      return this.fetchFromApi<void>('/api/chat/history/clear', {
        method: 'POST'
      })
    })
  }
}
