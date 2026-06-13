import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

// Mock lucide-react icons
vi.mock('lucide-react', () => {
  const React = require('react')
  const icons = ['Lightbulb', 'MonitorSpeaker', 'Power', 'Snowflake', 'Thermometer']
  const result: Record<string, any> = {}
  for (const name of icons) {
    result[name] = (props: any) => React.createElement('span', { ...props, 'data-testid': `icon-${name}` })
  }
  return result
})

import { DeviceCard } from '../components/DeviceCard'

const mockDevice = {
  id: 'light-1',
  name: 'Living Room Light',
  type: 'light' as const,
  state: 'on',
  onToggle: vi.fn()
}

describe('DeviceCard', () => {
  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  it('renders the device name', () => {
    render(<DeviceCard {...mockDevice} />)
    expect(screen.getByText('Living Room Light')).toBeTruthy()
  })

  it('renders the device type', () => {
    render(<DeviceCard {...mockDevice} />)
    expect(screen.getByText('light')).toBeTruthy()
  })

  it('renders on status indicator when device is on', () => {
    render(<DeviceCard {...mockDevice} />)
    expect(screen.getByText(/已开启/)).toBeTruthy()
  })

  it('renders off status indicator when device is off', () => {
    render(<DeviceCard {...mockDevice} state="off" />)
    expect(screen.getByText(/已关闭/)).toBeTruthy()
  })

  it('renders toggle button for light type', () => {
    render(<DeviceCard {...mockDevice} />)
    // The toggle button is the round element with onClick
    const toggleButton = screen.getByRole('button')
    expect(toggleButton).toBeTruthy()
  })

  it('calls onToggle with device id when toggle is clicked', () => {
    const onToggle = vi.fn()
    render(<DeviceCard {...mockDevice} onToggle={onToggle} />)
    const toggleButton = screen.getByRole('button')
    fireEvent.click(toggleButton)
    expect(onToggle).toHaveBeenCalledWith('light-1')
  })

  it('does not render toggle for sensor type', () => {
    render(<DeviceCard {...mockDevice} type="sensor" />)
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('renders toggle for switch type', () => {
    render(<DeviceCard {...mockDevice} type="switch" />)
    expect(screen.getByRole('button')).toBeTruthy()
  })

  it('renders toggle for media_player type', () => {
    render(<DeviceCard {...mockDevice} type="media_player" />)
    expect(screen.getByRole('button')).toBeTruthy()
  })

  it('renders state text', () => {
    render(<DeviceCard {...mockDevice} />)
    expect(screen.getByText(/on/)).toBeTruthy()
  })
})
