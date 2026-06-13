import { Button } from '@cherrystudio/ui'
import { Heart, X } from 'lucide-react'
import type { FC } from 'react'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'

/** Mock health & environment data */
const MOCK_HEALTH = {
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

export interface HealthData {
  heartRate: number
  spo2: number
  steps: number
  stepsGoal: number
  sleepHours: number
  temperature: number
  humidity: number
  pm25: number
  co2: number
}

export interface HealthPanelProps {
  visible: boolean
  onClose: () => void
  data?: HealthData
}

/** Generate simple AI suggestions based on health & environment data */
function generateSuggestions(data: HealthData, t: (key: string, defaultValue?: string) => string): string[] {
  const suggestions: string[] = []

  if (data.steps < 5000) {
    suggestions.push(t('aiOffice.health.suggestion.lowSteps', '🚶 今日步数较少，建议起来活动一下'))
  }

  if (data.heartRate > 100) {
    suggestions.push(t('aiOffice.health.suggestion.highHeartRate', '❤️ 心率偏高，请注意休息放松'))
  } else if (data.heartRate < 60) {
    suggestions.push(t('aiOffice.health.suggestion.lowHeartRate', '❤️ 心率偏低，如有不适请及时就医'))
  }

  if (data.spo2 < 95) {
    suggestions.push(t('aiOffice.health.suggestion.lowSpo2', '🫁 血氧偏低，建议深呼吸或通风'))
  }

  if (data.pm25 > 75) {
    suggestions.push(t('aiOffice.health.suggestion.badAir', '🌫️ 空气质量不佳，建议关窗或开启净化器'))
  } else if (data.pm25 > 35) {
    suggestions.push(t('aiOffice.health.suggestion.moderateAir', '🌫️ 空气质量一般，建议适当通风'))
  }

  if (data.co2 > 1000) {
    suggestions.push(t('aiOffice.health.suggestion.highCo2', '💨 CO₂ 浓度偏高，建议开窗通风'))
  }

  if (data.sleepHours < 7) {
    suggestions.push(t('aiOffice.health.suggestion.lowSleep', '😴 睡眠不足，建议今晚早点休息'))
  }

  if (data.humidity < 30) {
    suggestions.push(t('aiOffice.health.suggestion.dryAir', '💧 空气干燥，建议使用加湿器'))
  } else if (data.humidity > 70) {
    suggestions.push(t('aiOffice.health.suggestion.humidAir', '💧 湿度偏高，建议除湿'))
  }

  if (suggestions.length === 0) {
    suggestions.push(t('aiOffice.health.suggestion.allGood', '✅ 各项指标正常，继续保持良好状态！'))
  }

  return suggestions
}

/** Format sleep hours to HH:MM */
function formatSleep(hours: number): string {
  const h = Math.floor(hours)
  const m = Math.round((hours - h) * 60)
  return `${h}h ${m}m`
}

const HealthPanel: FC<HealthPanelProps> = ({ visible, onClose, data = MOCK_HEALTH }) => {
  const { t } = useTranslation()
  const suggestions = useMemo(() => generateSuggestions(data, t), [data, t])

  return (
    <div
      style={{
        position: 'absolute',
        top: 0,
        right: 0,
        bottom: 0,
        width: 320,
        zIndex: 20,
        background: 'rgba(15, 15, 30, 0.92)',
        backdropFilter: 'blur(12px)',
        borderLeft: '1px solid rgba(255, 255, 255, 0.08)',
        transform: visible ? 'translateX(0)' : 'translateX(100%)',
        transition: 'transform 0.3s ease-in-out',
        overflowY: 'auto',
        padding: 16,
        display: 'flex',
        flexDirection: 'column',
        gap: 12
      }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{ color: 'rgba(255,255,255,0.9)', fontSize: 16, fontWeight: 600 }}>
          🏥 {t('aiOffice.health.title', '健康数据')}
        </span>
        <Button variant="ghost" size="icon-sm" onClick={onClose} className="text-white/50 hover:text-white/80">
          <X className="size-4" />
        </Button>
      </div>

      {/* Health Data Section */}
      <div className="rounded-lg border border-white/[0.08] bg-white/[0.04]" style={{ padding: 12 }}>
        <div style={{ borderBottom: '1px solid rgba(255,255,255,0.08)', paddingBottom: 8, marginBottom: 12 }}>
          <span style={{ color: 'rgba(255,255,255,0.8)', fontSize: 14, fontWeight: 500 }}>
            ❤️ {t('aiOffice.health.sectionHealth', '健康数据')}
          </span>
        </div>

        {/* Heart Rate */}
        <div style={{ display: 'flex', alignItems: 'center', marginBottom: 12 }}>
          <Heart className="mr-2 animate-pulse text-[#ff4d4f]" size={20} />
          <div>
            <div style={{ color: 'rgba(255,255,255,0.5)', fontSize: 12 }}>{t('aiOffice.health.heartRate', '心率')}</div>
            <div style={{ color: 'rgba(255,255,255,0.9)', fontSize: 20, fontWeight: 600 }}>
              {data.heartRate} <span style={{ fontSize: 12 }}>BPM</span>
            </div>
          </div>
        </div>

        {/* SpO2 */}
        <div style={{ marginBottom: 12 }}>
          <div style={{ color: 'rgba(255,255,255,0.5)', fontSize: 12 }}>{t('aiOffice.health.spo2', '血氧 SpO2')}</div>
          <div style={{ color: data.spo2 >= 95 ? '#52c41a' : '#faad14', fontSize: 20, fontWeight: 600 }}>
            {data.spo2}
            <span style={{ fontSize: 12 }}>%</span>
          </div>
          {/* Progress bar */}
          <div className="mt-1 h-1.5 rounded-full bg-white/10">
            <div
              className="h-full rounded-full transition-all"
              style={{
                width: `${data.spo2}%`,
                background: data.spo2 >= 95 ? '#52c41a' : '#faad14'
              }}
            />
          </div>
        </div>

        {/* Steps */}
        <div style={{ marginBottom: 12 }}>
          <div style={{ color: 'rgba(255,255,255,0.5)', fontSize: 12 }}>{t('aiOffice.health.steps', '今日步数')}</div>
          <div style={{ color: 'rgba(255,255,255,0.9)', fontSize: 20, fontWeight: 600 }}>
            {data.steps} <span style={{ fontSize: 12 }}>/ {data.stepsGoal.toLocaleString()}</span>
          </div>
          <div className="mt-1 h-1.5 rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-[#1890ff] transition-all"
              style={{ width: `${Math.round((data.steps / (data.stepsGoal || 1)) * 100)}%` }}
            />
          </div>
        </div>

        {/* Sleep */}
        <div>
          <div style={{ color: 'rgba(255,255,255,0.5)', fontSize: 12 }}>{t('aiOffice.health.sleep', '睡眠时长')}</div>
          <div style={{ color: data.sleepHours >= 7 ? '#52c41a' : '#faad14', fontSize: 20, fontWeight: 600 }}>
            {formatSleep(data.sleepHours)}
          </div>
        </div>
      </div>

      {/* Environment Section */}
      <div className="rounded-lg border border-white/[0.08] bg-white/[0.04]" style={{ padding: 12 }}>
        <div style={{ borderBottom: '1px solid rgba(255,255,255,0.08)', paddingBottom: 8, marginBottom: 12 }}>
          <span style={{ color: 'rgba(255,255,255,0.8)', fontSize: 14, fontWeight: 500 }}>
            🌍 {t('aiOffice.health.sectionEnv', '环境数据')}
          </span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <div>
            <div style={{ color: 'rgba(255,255,255,0.5)', fontSize: 12 }}>
              🌡️ {t('aiOffice.health.temperature', '温度')}
            </div>
            <div style={{ color: 'rgba(255,255,255,0.9)', fontSize: 18, fontWeight: 600 }}>{data.temperature}°C</div>
          </div>
          <div>
            <div style={{ color: 'rgba(255,255,255,0.5)', fontSize: 12 }}>
              💧 {t('aiOffice.health.humidity', '湿度')}
            </div>
            <div style={{ color: 'rgba(255,255,255,0.9)', fontSize: 18, fontWeight: 600 }}>{data.humidity}%</div>
          </div>
          <div>
            <div style={{ color: 'rgba(255,255,255,0.5)', fontSize: 12 }}>🌫️ PM2.5</div>
            <div
              style={{
                color: data.pm25 <= 35 ? '#52c41a' : data.pm25 <= 75 ? '#faad14' : '#ff4d4f',
                fontSize: 18,
                fontWeight: 600
              }}>
              {data.pm25} μg/m³
            </div>
          </div>
          <div>
            <div style={{ color: 'rgba(255,255,255,0.5)', fontSize: 12 }}>💨 CO₂</div>
            <div
              style={{
                color: data.co2 <= 800 ? '#52c41a' : data.co2 <= 1000 ? '#faad14' : '#ff4d4f',
                fontSize: 18,
                fontWeight: 600
              }}>
              {data.co2} ppm
            </div>
          </div>
        </div>
      </div>

      {/* AI Suggestions */}
      <div className="rounded-lg border border-white/[0.08] bg-white/[0.04]" style={{ padding: 12 }}>
        <div style={{ borderBottom: '1px solid rgba(255,255,255,0.08)', paddingBottom: 8, marginBottom: 12 }}>
          <span style={{ color: 'rgba(255,255,255,0.8)', fontSize: 14, fontWeight: 500 }}>
            💡 {t('aiOffice.health.suggestions', 'AI 建议')}
          </span>
        </div>
        <ul style={{ margin: 0, paddingLeft: 16 }}>
          {suggestions.map((s, i) => (
            <li
              key={i}
              style={{
                color: 'rgba(255,255,255,0.75)',
                fontSize: 13,
                lineHeight: '22px',
                marginBottom: 4
              }}>
              {s}
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

export default HealthPanel
