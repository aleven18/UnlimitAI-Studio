import { loggerService } from '@logger'
import { BaseService, Injectable, Phase, ServicePhase } from '@main/core/lifecycle'
import { IpcChannel } from '@shared/IpcChannel'
import type {
  ActivityRecord,
  AlertRecord,
  DashboardData,
  HealthApiResult,
  HealthStatus,
  HeartRateRecord,
  SleepRecord
} from '@shared/health/types'

const logger = loggerService.withContext('HealthBridgeService')

const HEALTH_API_BASE = 'http://localhost:8100'

@Injectable('HealthBridgeService')
@ServicePhase(Phase.WhenReady)
export class HealthBridgeService extends BaseService {
  private async fetchFromApi<T>(endpoint: string): Promise<HealthApiResult<T>> {
    try {
      const url = `${HEALTH_API_BASE}${endpoint}`
      const response = await fetch(url, { signal: AbortSignal.timeout(5000) })

      if (!response.ok) {
        const errorText = await response.text().catch(() => 'Unknown error')
        logger.error(`Health API ${endpoint} returned ${response.status}: ${errorText}`)
        return { success: false, error: `HTTP ${response.status}: ${errorText}` }
      }

      const data = (await response.json()) as T
      return { success: true, data }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error'
      logger.error(`Health API ${endpoint} failed: ${message}`)
      return { success: false, error: message }
    }
  }

  protected onInit(): void {
    this.registerIpcHandlers()
  }

  private registerIpcHandlers(): void {
    this.ipcHandle(IpcChannel.Health_GetStatus, async (): Promise<HealthApiResult<HealthStatus>> => {
      return this.fetchFromApi<HealthStatus>('/health')
    })

    this.ipcHandle(IpcChannel.Health_GetDashboard, async (): Promise<HealthApiResult<DashboardData>> => {
      return this.fetchFromApi<DashboardData>('/dashboard')
    })

    this.ipcHandle(IpcChannel.Health_GetHeartRate, async (): Promise<HealthApiResult<HeartRateRecord[]>> => {
      return this.fetchFromApi<HeartRateRecord[]>('/heart-rate')
    })

    this.ipcHandle(IpcChannel.Health_GetSleep, async (): Promise<HealthApiResult<SleepRecord[]>> => {
      return this.fetchFromApi<SleepRecord[]>('/sleep')
    })

    this.ipcHandle(IpcChannel.Health_GetActivity, async (): Promise<HealthApiResult<ActivityRecord[]>> => {
      return this.fetchFromApi<ActivityRecord[]>('/activity')
    })

    this.ipcHandle(IpcChannel.Health_GetAlerts, async (): Promise<HealthApiResult<AlertRecord[]>> => {
      return this.fetchFromApi<AlertRecord[]>('/alerts')
    })
  }
}
