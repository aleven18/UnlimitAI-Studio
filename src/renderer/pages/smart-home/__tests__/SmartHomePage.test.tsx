import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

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

// Mock useSmartHome hook
const mockFetchDevices = vi.fn()
const mockControlDevice = vi.fn()
const mockSendChatMessage = vi.fn()

vi.mock('@renderer/hooks/useSmartHome', () => ({
  useSmartHome: () => ({
    devices: [],
    chatHistory: [],
    loading: false,
    fetchDevices: mockFetchDevices,
    controlDevice: mockControlDevice,
    sendChatMessage: mockSendChatMessage
  })
}))

// Mock child components
vi.mock('../components/DeviceCard', () => ({
  DeviceCard: () => <div data-testid="device-card">DeviceCard</div>
}))

vi.mock('../components/LingLongChat', () => ({
  LingLongChat: () => <div data-testid="linglong-chat">Chat</div>
}))

import SmartHomePage from '../SmartHomePage'

describe('SmartHomePage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  afterEach(() => {
    cleanup()
  })

  it('renders the page title', () => {
    render(<SmartHomePage />)
    expect(screen.getByText('🏠 智能家居')).toBeTruthy()
  })

  it('renders the refresh button', () => {
    render(<SmartHomePage />)
    expect(screen.getByText('🔄 刷新设备')).toBeTruthy()
  })

  it('calls fetchDevices when refresh button is clicked', () => {
    render(<SmartHomePage />)
    fireEvent.click(screen.getByText('🔄 刷新设备'))
    expect(mockFetchDevices).toHaveBeenCalled()
  })

  it('shows empty state when no devices', () => {
    render(<SmartHomePage />)
    expect(screen.getByText(/暂无设备/)).toBeTruthy()
  })

  it('renders the LingLongChat component', () => {
    render(<SmartHomePage />)
    expect(screen.getByTestId('linglong-chat')).toBeTruthy()
  })
})
