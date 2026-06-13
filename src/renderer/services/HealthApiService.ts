import { loggerService } from '@logger'
import type {
  ActivityRecord,
  AlertRecord,
  DashboardData,
  HealthApiResult,
  HealthStatus,
  HeartRateRecord,
  SleepRecord
} from '@shared/health/types'

const logger = loggerService.withContext('HealthApiService')

/**
 * Renderer-side API client for Health data.
 * Delegates to window.api.health which is bridged via IPC to HealthBridgeService.
 */
class HealthApiService {
  async getStatus(): Promise<HealthApiResult<HealthStatus>> {
    try {
      return await window.api.health.getStatus()
    } catch (error) {
      logger.error('Failed to get health status:', error as Error)
      return { success: false, error: (error as Error).message }
    }
  }

  async getDashboard(): Promise<HealthApiResult<DashboardData>> {
    try {
      return await window.api.health.getDashboard()
    } catch (error) {
      logger.error('Failed to get health dashboard:', error as Error)
      return { success: false, error: (error as Error).message }
    }
  }

  async getHeartRate(): Promise<HealthApiResult<HeartRateRecord[]>> {
    try {
      return await window.api.health.getHeartRate()
    } catch (error) {
      logger.error('Failed to get heart rate data:', error as Error)
      return { success: false, error: (error as Error).message }
    }
  }

  async getSleep(): Promise<HealthApiResult<SleepRecord[]>> {
    try {
      return await window.api.health.getSleep()
    } catch (error) {
      logger.error('Failed to get sleep data:', error as Error)
      return { success: false, error: (error as Error).message }
    }
  }

  async getActivity(): Promise<HealthApiResult<ActivityRecord[]>> {
    try {
      return await window.api.health.getActivity()
    } catch (error) {
      logger.error('Failed to get activity data:', error as Error)
      return { success: false, error: (error as Error).message }
    }
  }

  async getAlerts(): Promise<HealthApiResult<AlertRecord[]>> {
    try {
      return await window.api.health.getAlerts()
    } catch (error) {
      logger.error('Failed to get health alerts:', error as Error)
      return { success: false, error: (error as Error).message }
    }
  }
}

export const healthApiService = new HealthApiService()
