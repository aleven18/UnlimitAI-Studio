import { loggerService } from '@logger'
import type { ChatMessage, SmartDevice, SmartHomeApiResult } from '@shared/home/types'

const logger = loggerService.withContext('SmartHomeApiService')

/**
 * Renderer-side API client for Smart Home data.
 * Delegates to window.api.smartHome which is bridged via IPC to SmartHomeBridgeService.
 */
class SmartHomeApiService {
  async getDevices(): Promise<SmartHomeApiResult<SmartDevice[]>> {
    try {
      return await window.api.smartHome.getDevices()
    } catch (error) {
      logger.error('Failed to get devices:', error as Error)
      return { success: false, error: (error as Error).message }
    }
  }

  async getDeviceStatus(deviceId: string): Promise<SmartHomeApiResult<SmartDevice>> {
    try {
      return await window.api.smartHome.getDeviceStatus(deviceId)
    } catch (error) {
      logger.error('Failed to get device status:', error as Error)
      return { success: false, error: (error as Error).message }
    }
  }

  async controlDevice(
    deviceId: string,
    action: string,
    params?: Record<string, unknown>
  ): Promise<SmartHomeApiResult<unknown>> {
    try {
      return await window.api.smartHome.controlDevice(deviceId, action, params)
    } catch (error) {
      logger.error('Failed to control device:', error as Error)
      return { success: false, error: (error as Error).message }
    }
  }

  async chat(message: string, context?: Record<string, unknown>): Promise<SmartHomeApiResult<ChatMessage>> {
    try {
      return await window.api.smartHome.chat(message, context)
    } catch (error) {
      logger.error('Failed to send chat message:', error as Error)
      return { success: false, error: (error as Error).message }
    }
  }

  async getChatHistory(): Promise<SmartHomeApiResult<ChatMessage[]>> {
    try {
      return await window.api.smartHome.getChatHistory()
    } catch (error) {
      logger.error('Failed to get chat history:', error as Error)
      return { success: false, error: (error as Error).message }
    }
  }

  async clearChatHistory(): Promise<SmartHomeApiResult<void>> {
    try {
      return await window.api.smartHome.clearChatHistory()
    } catch (error) {
      logger.error('Failed to clear chat history:', error as Error)
      return { success: false, error: (error as Error).message }
    }
  }
}

export const smartHomeApiService = new SmartHomeApiService()
