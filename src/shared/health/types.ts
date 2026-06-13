/** Health API shared type definitions */

export interface HealthStatus {
  status: 'healthy' | 'unhealthy' | 'degraded'
  timestamp: string
  uptime?: number
  version?: string
}

export interface DashboardData {
  summary: {
    totalRecords: number
    lastSync: string | null
    activeAlerts: number
  }
  heartRate?: {
    latest: number | null
    average: number | null
    unit: string
  }
  sleep?: {
    lastNightDuration: number | null
    averageDuration: number | null
    unit: string
  }
  activity?: {
    todaySteps: number | null
    todayCalories: number | null
    unit: string
  }
}

export interface HeartRateRecord {
  id: string
  value: number
  unit: string
  timestamp: string
  source?: string
}

export interface SleepRecord {
  id: string
  duration: number
  unit: string
  quality?: string
  startTime: string
  endTime: string
  source?: string
}

export interface ActivityRecord {
  id: string
  steps?: number
  calories?: number
  distance?: number
  unit: string
  timestamp: string
  type?: string
  source?: string
}

export interface AlertRecord {
  id: string
  type: string
  severity: 'low' | 'medium' | 'high' | 'critical'
  message: string
  timestamp: string
  acknowledged: boolean
}

export interface HealthApiResult<T> {
  success: boolean
  data?: T
  error?: string
}
