import { useCallback, useEffect, useRef, useState } from 'react'

import type { HealthData } from '../HealthPanel'
import type { HealthAwarenessResult } from './useHealthAwareness'
import { evaluateHealthAwareness } from './useHealthAwareness'

// ─── Types ────────────────────────────────────────────────────────

export interface HealthMonitoringResult {
  healthData: HealthData
  awareness: HealthAwarenessResult
  updateHealthData: (data: Partial<HealthData>) => void
  connectWebSocket: (url: string) => void
  disconnectWebSocket: () => void
  isConnected: boolean
  lastUpdate: Date | null
}

// ─── Constants ────────────────────────────────────────────────────

/**
 * Default WebSocket URL for the smart-band health data backend.
 * The FastAPI backend runs on port 8100 (mapped from container 8000).
 * The device_id segment defaults to "default" for the desktop dashboard.
 */
const DEFAULT_WS_URL = 'ws://localhost:8100/ws/health/default'

/** Maximum reconnection attempts before giving up. */
const MAX_RECONNECT_ATTEMPTS = 3

/** Base delay (ms) for exponential back-off reconnection. */
const RECONNECT_BASE_DELAY = 1000

// ─── Mock data ────────────────────────────────────────────────────

const MOCK_HEALTH_DATA: HealthData = {
  heartRate: 72,
  spo2: 98,
  steps: 6523,
  stepsGoal: 10000,
  sleepHours: 7.5,
  temperature: 24.5,
  humidity: 45,
  pm25: 35,
  co2: 650
}

// ─── Hook ─────────────────────────────────────────────────────────

/**
 * Manages health data state, periodic awareness checks, and optional
 * WebSocket connection to a smart-band backend.
 */
export function useHealthMonitoring(): HealthMonitoringResult {
  const [healthData, setHealthData] = useState<HealthData>(MOCK_HEALTH_DATA)
  const [awareness, setAwareness] = useState<HealthAwarenessResult>(() => evaluateHealthAwareness(MOCK_HEALTH_DATA))
  const [isConnected, setIsConnected] = useState(false)
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null)

  const wsRef = useRef<WebSocket | null>(null)
  const checkIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const reconnectAttemptRef = useRef(0)
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const currentUrlRef = useRef<string | null>(null)
  const isUnmountedRef = useRef(false)

  // ── Update health data & re-evaluate ─────────────────────────
  const updateHealthData = useCallback((partial: Partial<HealthData>) => {
    setHealthData((prev) => {
      const next = { ...prev, ...partial }
      setAwareness(evaluateHealthAwareness(next))
      setLastUpdate(new Date())
      return next
    })
  }, [])

  // ── Periodic check (every 30 s) ──────────────────────────────
  useEffect(() => {
    checkIntervalRef.current = setInterval(() => {
      setHealthData((prev) => {
        const result = evaluateHealthAwareness(prev)
        setAwareness(result)
        return prev
      })
    }, 30_000)

    return () => {
      if (checkIntervalRef.current) clearInterval(checkIntervalRef.current)
    }
  }, [])

  // ── Clear reconnect timer helper ────────────────────────────
  const clearReconnectTimer = useCallback(() => {
    if (reconnectTimerRef.current) {
      clearTimeout(reconnectTimerRef.current)
      reconnectTimerRef.current = null
    }
  }, [])

  // ── WebSocket ────────────────────────────────────────────────
  const disconnectWebSocket = useCallback(() => {
    clearReconnectTimer()
    reconnectAttemptRef.current = 0
    if (wsRef.current) {
      wsRef.current.close()
      wsRef.current = null
    }
    setIsConnected(false)
  }, [clearReconnectTimer])

  const connectWebSocket = useCallback(
    (url: string) => {
      // Close any existing connection
      disconnectWebSocket()

      currentUrlRef.current = url
      reconnectAttemptRef.current = 0

      try {
        const ws = new WebSocket(url)
        wsRef.current = ws

        ws.onopen = () => {
          setIsConnected(true)
          reconnectAttemptRef.current = 0
        }

        ws.onmessage = (event) => {
          try {
            const parsed = JSON.parse(event.data)
            // Backend wraps messages as { type: "health"|"environment"|"alert", data: {...} }
            const healthPayload: Partial<HealthData> =
              parsed && typeof parsed === 'object' && 'data' in parsed ? parsed.data : parsed
            // Filter out non-number fields to prevent bad data from corrupting state
            const sanitized: Partial<HealthData> = {}
            for (const [key, value] of Object.entries(healthPayload)) {
              if (typeof value === 'number') {
                ;(sanitized as Record<string, number>)[key] = value
              }
            }
            updateHealthData(sanitized)
          } catch {
            // Ignore malformed messages
          }
        }

        ws.onclose = () => {
          setIsConnected(false)
          if (wsRef.current === ws) wsRef.current = null
          // Attempt reconnection with exponential back-off
          if (!isUnmountedRef.current && currentUrlRef.current) {
            const attempt = reconnectAttemptRef.current
            if (attempt < MAX_RECONNECT_ATTEMPTS) {
              const delay = RECONNECT_BASE_DELAY * Math.pow(2, attempt)
              reconnectAttemptRef.current = attempt + 1
              reconnectTimerRef.current = setTimeout(() => {
                if (currentUrlRef.current && !isUnmountedRef.current) {
                  connectWebSocket(currentUrlRef.current)
                }
              }, delay)
            }
          }
        }

        ws.onerror = () => {
          setIsConnected(false)
        }
      } catch {
        setIsConnected(false)
      }
    },
    [disconnectWebSocket, updateHealthData]
  )

  // ── Fix #6: Auto-connect to default address on mount ─────────
  useEffect(() => {
    isUnmountedRef.current = false
    connectWebSocket(DEFAULT_WS_URL)

    return () => {
      isUnmountedRef.current = true
      clearReconnectTimer()
      if (wsRef.current) wsRef.current.close()
    }
  }, [connectWebSocket, clearReconnectTimer])

  return {
    healthData,
    awareness,
    updateHealthData,
    connectWebSocket,
    disconnectWebSocket,
    isConnected,
    lastUpdate
  }
}
