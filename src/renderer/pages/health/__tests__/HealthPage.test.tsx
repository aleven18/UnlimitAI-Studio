import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

// Mock i18next
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (_key: string, fallback: string) => fallback,
    i18n: { language: 'zh' }
  })
}))

// Mock child components to isolate HealthPage rendering
vi.mock('../components/HealthDashboard', () => ({
  HealthDashboard: () => <div data-testid="health-dashboard">Dashboard</div>
}))

vi.mock('../components/HeartRateChart', () => ({
  HeartRateChart: () => <div data-testid="heart-rate-chart">HeartRate</div>
}))

vi.mock('../components/SleepAnalysis', () => ({
  SleepAnalysis: () => <div data-testid="sleep-analysis">Sleep</div>
}))

vi.mock('../components/ActivityTracker', () => ({
  ActivityTracker: () => <div data-testid="activity-tracker">Activity</div>
}))

vi.mock('../components/AIHealthAdvisor', () => ({
  AIHealthAdvisor: () => <div data-testid="ai-health-advisor">Advisor</div>
}))

import HealthPage from '../HealthPage'

describe('HealthPage', () => {
  afterEach(() => {
    cleanup()
  })

  it('renders the page container', () => {
    const { container } = render(<HealthPage />)
    expect(container.firstChild).toBeTruthy()
  })

  it('renders all health sub-components', () => {
    render(<HealthPage />)
    expect(screen.getByTestId('health-dashboard')).toBeTruthy()
    expect(screen.getByTestId('heart-rate-chart')).toBeTruthy()
    expect(screen.getByTestId('sleep-analysis')).toBeTruthy()
    expect(screen.getByTestId('activity-tracker')).toBeTruthy()
    expect(screen.getByTestId('ai-health-advisor')).toBeTruthy()
  })
})
