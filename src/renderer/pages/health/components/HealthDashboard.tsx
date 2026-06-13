import { Box } from '@cherrystudio/ui'
import { Activity, Heart, Moon, TrendingUp } from 'lucide-react'
import { useTranslation } from 'react-i18next'

interface HealthStatCardProps {
  title: string
  value: string | number
  unit?: string
  icon: React.ReactNode
  color?: string
}

export function HealthStatCard({ title, value, unit, icon, color = 'text-blue-500' }: HealthStatCardProps) {
  return (
    <div className="rounded-xl border bg-background p-4 transition-shadow hover:shadow-md">
      <div className="flex items-center justify-between pb-2">
        <span className="text-sm font-medium text-muted-foreground">{title}</span>
        <div className={color}>{icon}</div>
      </div>
      <div className="text-2xl font-bold">
        {value}
        {unit && <span className="ml-1 text-sm font-normal text-muted-foreground">{unit}</span>}
      </div>
    </div>
  )
}

export function HealthDashboard() {
  const { t } = useTranslation()

  // TODO: Connect to real Health API data
  const stats = [
    {
      title: t('health.dashboard.steps', { defaultValue: '今日步数' }),
      value: '8,432',
      unit: t('health.dashboard.steps_unit', { defaultValue: '步' }),
      icon: <Activity size={20} />,
      color: 'text-green-500'
    },
    {
      title: t('health.dashboard.heart_rate', { defaultValue: '心率' }),
      value: '72',
      unit: t('health.dashboard.bpm', { defaultValue: 'bpm' }),
      icon: <Heart size={20} />,
      color: 'text-red-500'
    },
    {
      title: t('health.dashboard.sleep', { defaultValue: '睡眠时长' }),
      value: '7.5',
      unit: t('health.dashboard.hours', { defaultValue: '小时' }),
      icon: <Moon size={20} />,
      color: 'text-purple-500'
    },
    {
      title: t('health.dashboard.calories', { defaultValue: '消耗热量' }),
      value: '1,856',
      unit: t('health.dashboard.kcal', { defaultValue: 'kcal' }),
      icon: <TrendingUp size={20} />,
      color: 'text-orange-500'
    }
  ]

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {stats.map((stat) => (
        <HealthStatCard key={stat.title} {...stat} />
      ))}
    </div>
  )
}
