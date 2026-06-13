import { HealthDashboard } from './components/HealthDashboard'
import { HeartRateChart } from './components/HeartRateChart'
import { SleepAnalysis } from './components/SleepAnalysis'
import { ActivityTracker } from './components/ActivityTracker'
import { AIHealthAdvisor } from './components/AIHealthAdvisor'

export default function HealthPage() {
  return (
    <div className="flex h-full flex-col gap-4 overflow-y-auto p-4">
      <HealthDashboard />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-4">
        <HeartRateChart />
        <SleepAnalysis />
      </div>
      <ActivityTracker />
      <AIHealthAdvisor />
    </div>
  )
}
