import { cleanup, fireEvent, render, screen } from '@testing-library/react'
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

// Mock useHealthApi hook
const mockUseHealthApi = vi.fn()
vi.mock('@renderer/hooks/useHealthApi', () => ({
  useHealthApi: () => mockUseHealthApi()
}))

// Mock lucide-react
vi.mock('lucide-react', () => {
  const React = require('react')
  return {
    Send: (props: any) => React.createElement('span', { ...props, 'data-testid': 'icon-send' })
  }
})

import { AIHealthAdvisor } from '../components/AIHealthAdvisor'

describe('AIHealthAdvisor', () => {
  beforeEach(() => {
    mockUseHealthApi.mockReturnValue({
      dashboard: null,
      status: { status: 'ok' }
    })
  })

  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  it('renders the advisor title', () => {
    render(<AIHealthAdvisor />)
    expect(screen.getByText('AI 健康顾问')).toBeTruthy()
  })

  it('renders the initial greeting message', () => {
    render(<AIHealthAdvisor />)
    // The greeting should include "你好" since status is ok
    expect(screen.getByText(/你好/)).toBeTruthy()
  })

  it('renders the text input', () => {
    render(<AIHealthAdvisor />)
    expect(screen.getByPlaceholderText('输入健康问题...')).toBeTruthy()
  })

  it('renders the send button', () => {
    render(<AIHealthAdvisor />)
    expect(screen.getByTestId('icon-send')).toBeTruthy()
  })

  it('send button is disabled when input is empty', () => {
    render(<AIHealthAdvisor />)
    const sendButton = screen.getByTestId('icon-send').closest('button')!
    expect(sendButton).toBeDisabled()
  })

  it('send button becomes enabled when input has text', () => {
    render(<AIHealthAdvisor />)
    const input = screen.getByPlaceholderText('输入健康问题...')
    fireEvent.change(input, { target: { value: 'How much should I exercise?' } })
    const sendButton = screen.getByTestId('icon-send').closest('button')!
    expect(sendButton).not.toBeDisabled()
  })

  it('sends a message when input is filled and send is clicked', async () => {
    render(<AIHealthAdvisor />)
    const input = screen.getByPlaceholderText('输入健康问题...')
    fireEvent.change(input, { target: { value: 'Hello advisor' } })

    const sendButton = screen.getByTestId('icon-send').closest('button')!
    fireEvent.click(sendButton)

    // After sending, input should be cleared and user message should appear
    expect(input).toHaveProperty('value', '')
  })

  it('shows disconnected status when Health API is not ok', () => {
    mockUseHealthApi.mockReturnValue({
      dashboard: null,
      status: { status: 'error' }
    })
    render(<AIHealthAdvisor />)
    expect(screen.getByText(/未连接/)).toBeTruthy()
  })
})
