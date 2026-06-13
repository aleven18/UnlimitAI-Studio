import { useCallback, useEffect, useState } from 'react'

import { healthApiService } from '@renderer/services/HealthApiService'
import type {
  ActivityRecord,
  AlertRecord,
  DashboardData,
  HealthStatus,
  HeartRateRecord,
  SleepRecord
} from '@shared/health/types'

interface UseHealthApiState {
  status: HealthStatus | null
  dashboard: DashboardData | null
  heartRate: HeartRateRecord[]
  sleep: SleepRecord[]
  activity: ActivityRecord[]
  alerts: AlertRecord[]
  loading: boolean
  error: string | null
}

const initialState: UseHealthApiState = {
  status: null,
  dashboard: null,
  heartRate: [],
  sleep: [],
  activity: [],
  alerts: [],
  loading: false,
  error: null
}

/**
 * React hook for Health API data access.
 * Provides fetch functions and auto-refresh with loading/error state.
 */
export function useHealthApi(autoRefreshMs?: number) {
  const [state, setState] = useState<UseHealthApiState>(initialState)

  const fetchAll = useCallback(async () => {
    setState((prev) => ({ ...prev, loading: true, error: null }))
    try {
      const [statusResult, dashboardResult, heartRateResult, sleepResult, activityResult, alertsResult] =
        await Promise.all([
          healthApiService.getStatus(),
          healthApiService.getDashboard(),
          healthApiService.getHeartRate(),
          healthApiService.getSleep(),
          healthApiService.getActivity(),
          healthApiService.getAlerts()
        ])

      const errors = [statusResult, dashboardResult, heartRateResult, sleepResult, activityResult, alertsResult]
        .filter((r) => !r.success)
        .map((r) => r.error)
        .filter(Boolean)

      setState({
        status: statusResult.data ?? null,
        dashboard: dashboardResult.data ?? null,
        heartRate: heartRateResult.data ?? [],
        sleep: sleepResult.data ?? [],
        activity: activityResult.data ?? [],
        alerts: alertsResult.data ?? [],
        loading: false,
        error: errors.length > 0 ? errors.join('; ') : null
      })
    } catch (error) {
      setState((prev) => ({
        ...prev,
        loading: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      }))
    }
  }, [])

  const fetchStatus = useCallback(async () => {
    const result = await healthApiService.getStatus()
    if (result.success && result.data) {
      setState((prev) => ({ ...prev, status: result.data! }))
    }
    return result
  }, [])

  const fetchDashboard = useCallback(async () => {
    const result = await healthApiService.getDashboard()
    if (result.success && result.data) {
      setState((prev) => ({ ...prev, dashboard: result.data! }))
    }
    return result
  }, [])

  const fetchHeartRate = useCallback(async () => {
    const result = await healthApiService.getHeartRate()
    if (result.success && result.data) {
      setState((prev) => ({ ...prev, heartRate: result.data! }))
    }
    return result
  }, [])

  const fetchSleep = useCallback(async () => {
    const result = await healthApiService.getSleep()
    if (result.success && result.data) {
      setState((prev) => ({ ...prev, sleep: result.data! }))
    }
    return result
  }, [])

  const fetchActivity = useCallback(async () => {
    const result = await healthApiService.getActivity()
    if (result.success && result.data) {
      setState((prev) => ({ ...prev, activity: result.data! }))
    }
    return result
  }, [])

  const fetchAlerts = useCallback(async () => {
    const result = await healthApiService.getAlerts()
    if (result.success && result.data) {
      setState((prev) => ({ ...prev, alerts: result.data! }))
    }
    return result
  }, [])

  useEffect(() => {
    void fetchAll()

    if (!autoRefreshMs || autoRefreshMs <= 0) return

    const interval = setInterval(() => void fetchAll(), autoRefreshMs)
    return () => clearInterval(interval)
  }, [fetchAll, autoRefreshMs])

  return {
    ...state,
    fetchAll,
    fetchStatus,
    fetchDashboard,
    fetchHeartRate,
    fetchSleep,
    fetchActivity,
    fetchAlerts
  }
}
