import { useCallback, useEffect, useState } from 'react'

import { smartHomeApiService } from '@renderer/services/SmartHomeApiService'
import type { ChatMessage, SmartDevice, SmartHomeApiResult } from '@shared/home/types'

interface UseSmartHomeState {
  devices: SmartDevice[]
  chatHistory: ChatMessage[]
  loading: boolean
  error: string | null
}

const initialState: UseSmartHomeState = {
  devices: [],
  chatHistory: [],
  loading: false,
  error: null
}

/**
 * React hook for Smart Home API data access.
 * Provides fetch/control/chat functions with loading/error state.
 */
export function useSmartHome(autoRefreshMs?: number) {
  const [state, setState] = useState<UseSmartHomeState>(initialState)

  const fetchDevices = useCallback(async () => {
    setState((prev) => ({ ...prev, loading: true, error: null }))
    try {
      const result = await smartHomeApiService.getDevices()
      if (result.success && result.data) {
        setState((prev) => ({ ...prev, devices: result.data!, loading: false }))
      } else {
        setState((prev) => ({ ...prev, loading: false, error: result.error ?? 'Unknown error' }))
      }
      return result
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error'
      setState((prev) => ({ ...prev, loading: false, error: message }))
      return { success: false, error: message } as SmartHomeApiResult<SmartDevice[]>
    }
  }, [])

  const getDeviceStatus = useCallback(async (deviceId: string) => {
    return smartHomeApiService.getDeviceStatus(deviceId)
  }, [])

  const controlDevice = useCallback(
    async (deviceId: string, action: string, params?: Record<string, unknown>) => {
      const result = await smartHomeApiService.controlDevice(deviceId, action, params)
      if (result.success) {
        void fetchDevices()
      }
      return result
    },
    [fetchDevices]
  )

  const sendChatMessage = useCallback(async (message: string, context?: Record<string, unknown>) => {
    const result = await smartHomeApiService.chat(message, context)
    if (result.success) {
      void fetchChatHistory()
    }
    return result
  }, [])

  const fetchChatHistory = useCallback(async () => {
    const result = await smartHomeApiService.getChatHistory()
    if (result.success && result.data) {
      setState((prev) => ({ ...prev, chatHistory: result.data! }))
    }
    return result
  }, [])

  const clearChatHistory = useCallback(async () => {
    const result = await smartHomeApiService.clearChatHistory()
    if (result.success) {
      setState((prev) => ({ ...prev, chatHistory: [] }))
    }
    return result
  }, [])

  useEffect(() => {
    void fetchDevices()
    void fetchChatHistory()

    if (!autoRefreshMs || autoRefreshMs <= 0) return

    const interval = setInterval(() => {
      void fetchDevices()
    }, autoRefreshMs)
    return () => clearInterval(interval)
  }, [fetchDevices, fetchChatHistory, autoRefreshMs])

  return {
    ...state,
    fetchDevices,
    getDeviceStatus,
    controlDevice,
    sendChatMessage,
    fetchChatHistory,
    clearChatHistory
  }
}
