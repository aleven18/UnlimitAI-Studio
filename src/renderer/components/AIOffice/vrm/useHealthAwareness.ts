import type { HealthData } from '../HealthPanel'

// ─── Types ────────────────────────────────────────────────────────

export interface HealthAwarenessResult {
  /** VRM expression name to display. */
  suggestedExpression: string
  /** Expression weight 0–1. */
  expressionIntensity: number
  /** Override avatar animation state, or null to not override. */
  animationOverride: 'idle' | 'talking' | 'thinking' | null
  /** Alert messages the AI should surface to the user. */
  healthAlerts: string[]
  /** Whether the avatar should proactively alert the user. */
  shouldAlert: boolean
}

// ─── Rule engine ──────────────────────────────────────────────────

interface HealthRule {
  test: (data: HealthData) => boolean
  expression: string
  intensity: number
  animationOverride: 'idle' | 'talking' | 'thinking' | null
  alert: string
  /** Higher priority rules take precedence for expression selection. */
  priority: number
}

const RULES: HealthRule[] = [
  // ── Critical ──────────────────────────────────────────────────
  {
    test: (d) => d.heartRate > 120,
    expression: 'sad',
    intensity: 0.8,
    animationOverride: 'thinking',
    alert: '心率过高，建议停止运动！',
    priority: 100
  },
  {
    test: (d) => d.heartRate > 100,
    expression: 'surprised',
    intensity: 0.6,
    animationOverride: null,
    alert: '心率偏高，请注意休息',
    priority: 80
  },
  {
    test: (d) => d.spo2 < 95,
    expression: 'sad',
    intensity: 0.7,
    animationOverride: null,
    alert: '血氧偏低，请注意通风',
    priority: 90
  },
  // ── Environment ───────────────────────────────────────────────
  {
    test: (d) => d.pm25 > 75,
    expression: 'angry',
    intensity: 0.5,
    animationOverride: null,
    alert: '空气质量不佳，建议关闭窗户',
    priority: 60
  },
  {
    test: (d) => d.co2 > 1000,
    expression: 'neutral',
    intensity: 0.3,
    animationOverride: null,
    alert: 'CO2浓度偏高，建议开窗通风',
    priority: 55
  },
  {
    test: (d) => d.temperature < 18 || d.temperature > 30,
    expression: 'neutral',
    intensity: 0.3,
    animationOverride: null,
    alert: '温度不适',
    priority: 40
  },
  // ── Activity / sleep ──────────────────────────────────────────
  {
    test: (d) => d.steps >= d.stepsGoal && d.stepsGoal > 0,
    expression: 'happy',
    intensity: 0.7,
    animationOverride: null,
    alert: '今天运动目标达成！',
    priority: 20
  },
  {
    test: (d) => d.steps < 500,
    expression: 'neutral',
    intensity: 0.2,
    animationOverride: null,
    alert: '久坐提醒，起来活动一下吧',
    priority: 30
  },
  {
    test: (d) => d.sleepHours < 6,
    expression: 'neutral',
    intensity: 0.3,
    animationOverride: null,
    alert: '睡眠不足，注意休息',
    priority: 35
  }
]

// ─── Public API ───────────────────────────────────────────────────

/** Default (no-alert) result when everything is normal. */
const NORMAL_RESULT: HealthAwarenessResult = {
  suggestedExpression: 'relaxed',
  expressionIntensity: 0.3,
  animationOverride: null,
  healthAlerts: [],
  shouldAlert: false
}

/**
 * Analyse health data and produce avatar behaviour suggestions.
 *
 * Rules are evaluated independently – alerts accumulate. The expression
 * with the highest priority among triggered rules wins.
 */
export function evaluateHealthAwareness(data: HealthData): HealthAwarenessResult {
  const alerts: string[] = []
  let bestExpression = NORMAL_RESULT.suggestedExpression
  let bestIntensity = NORMAL_RESULT.expressionIntensity
  let bestOverride: HealthAwarenessResult['animationOverride'] = NORMAL_RESULT.animationOverride
  let bestPriority = -1

  for (const rule of RULES) {
    if (!rule.test(data)) continue

    alerts.push(rule.alert)

    if (rule.priority > bestPriority) {
      bestPriority = rule.priority
      bestExpression = rule.expression
      bestIntensity = rule.intensity
      bestOverride = rule.animationOverride
    }
  }

  if (alerts.length === 0) return NORMAL_RESULT

  return {
    suggestedExpression: bestExpression,
    expressionIntensity: bestIntensity,
    animationOverride: bestOverride,
    healthAlerts: alerts,
    shouldAlert: true
  }
}
