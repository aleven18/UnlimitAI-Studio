import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

// Mock i18next
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (_key: string, fallbackOrOptions: string | { defaultValue: string }) => {
      if (typeof fallbackOrOptions === 'object') return fallbackOrOptions.defaultValue
      return fallbackOrOptions
    },
    i18n: { language: 'zh' }
  })
}))

// Mock lucide-react icons
vi.mock('lucide-react', () => {
  const React = require('react')
  const icons = ['Activity', 'Heart', 'Moon', 'TrendingUp']
  const result: Record<string, any> = {}
  for (const name of icons) {
    result[name] = (props: any) => React.createElement('span', { ...props, 'data-testid': `icon-${name}` })
  }
  return result
})

import { HealthDashboard, HealthStatCard } from '../components/HealthDashboard'

describe('HealthDashboard', () => {
  afterEach(() => {
    cleanup()
  })

  it('renders all four stat cards', () => {
    render(<HealthDashboard />)
    expect(screen.getByText('今日步数')).toBeTruthy()
    expect(screen.getByText('心率')).toBeTruthy()
    expect(screen.getByText('睡眠时长')).toBeTruthy()
    expect(screen.getByText('消耗热量')).toBeTruthy()
  })

  it('renders formatted values with units', () => {
    render(<HealthDashboard />)
    expect(screen.getByText('8,432')).toBeTruthy()
    expect(screen.getByText('步')).toBeTruthy()
    expect(screen.getByText('72')).toBeTruthy()
    expect(screen.getByText('bpm')).toBeTruthy()
    expect(screen.getByText('7.5')).toBeTruthy()
    expect(screen.getByText('小时')).toBeTruthy()
    expect(screen.getByText('1,856')).toBeTruthy()
    expect(screen.getByText('kcal')).toBeTruthy()
  })

  it('renders icons for each stat card', () => {
    render(<HealthDashboard />)
    expect(screen.getByTestId('icon-Activity')).toBeTruthy()
    expect(screen.getByTestId('icon-Heart')).toBeTruthy()
    expect(screen.getByTestId('icon-Moon')).toBeTruthy()
    expect(screen.getByTestId('icon-TrendingUp')).toBeTruthy()
  })
})

describe('HealthStatCard', () => {
  afterEach(() => {
    cleanup()
  })

  it('renders title and value', () => {
    render(<HealthStatCard title="Test Stat" value="100" icon={<span data-testid="test-icon">📊</span>} />)
    expect(screen.getByText('Test Stat')).toBeTruthy()
    expect(screen.getByText('100')).toBeTruthy()
    expect(screen.getByTestId('test-icon')).toBeTruthy()
  })

  it('renders with unit when provided', () => {
    render(<HealthStatCard title="Steps" value="5,000" unit="步" icon={<span />} />)
    expect(screen.getByText('5,000')).toBeTruthy()
    expect(screen.getByText('步')).toBeTruthy()
  })

  it('renders without unit when not provided', () => {
    render(<HealthStatCard title="Score" value={95} icon={<span />} />)
    expect(screen.getByText('95')).toBeTruthy()
  })
})
