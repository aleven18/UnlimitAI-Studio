import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import UnlimitAIOauth from '../ProviderSpecific/UnlimitAIOauth'

const useProviderMock = vi.fn()
const useProviderAuthConfigMock = vi.fn()

vi.mock('@renderer/hooks/useProviders', () => ({
  useProvider: (...args: any[]) => useProviderMock(...args),
  useProviderAuthConfig: (...args: any[]) => useProviderAuthConfigMock(...args)
}))

vi.mock('@renderer/utils/oauth', () => ({
  oauthWithUnlimitAI: vi.fn()
}))

vi.mock('@cherrystudio/ui', async (importOriginal) => {
  const actual = await importOriginal<object>()

  return {
    ...actual,
    Skeleton: ({ className }: { className?: string }) => <div className={className} data-testid="skeleton" />
  }
})

vi.mock('@cherrystudio/ui/icons', () => ({
  Cherryin: {
    Avatar: ({ size }: { size?: number }) => <div data-testid="unlimitai-avatar">{size ?? 0}</div>
  }
}))

describe('UnlimitAIOauth', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    ;(window as any).toast = {
      success: vi.fn(),
      warning: vi.fn(),
      error: vi.fn()
    }
    ;(window as any).modal = {
      confirm: vi.fn()
    }
    ;(window as any).api = {
      getAppInfo: vi.fn().mockResolvedValue({}),
      unlimitai: {
        getBalance: vi.fn().mockResolvedValue({
          balance: 128.5,
          profile: {
            displayName: 'Siin',
            username: 'siin',
            email: 'siin@gmail.com',
            group: 'Pro'
          },
          monthlyUsageTokens: null,
          monthlySpend: 6.82
        }),
        logout: vi.fn().mockResolvedValue(undefined)
      }
    }
  })

  it('renders the logged-in card with balance and footer attribution', async () => {
    useProviderMock.mockReturnValue({
      provider: {
        id: 'unlimitai',
        name: 'UnlimitAI',
        apiKeys: [{ id: 'oauth-1', label: 'OAuth', isEnabled: true }],
        isEnabled: true
      },
      updateProvider: vi.fn(),
      addApiKey: vi.fn(),
      deleteApiKey: vi.fn()
    })
    useProviderAuthConfigMock.mockReturnValue({
      data: {
        type: 'oauth',
        clientId: 'client-id',
        accessToken: 'oauth-access',
        refreshToken: 'oauth-refresh'
      },
      isLoading: false,
      refetch: vi.fn()
    })

    render(<UnlimitAIOauth providerId="unlimitai" />)

    await waitFor(() => {
      expect(window.api.unlimitai.getBalance).toHaveBeenCalledWith('https://open.unlimitai.ai')
    })

    expect(screen.getByText('Siin')).toBeInTheDocument()
    expect(screen.getByText('siin@gmail.com')).toBeInTheDocument()
    expect(screen.getByText('Pro')).toBeInTheDocument()
    expect(screen.getByText('$128.50')).toBeInTheDocument()
    expect(screen.getByText(/api\.unlimitai\.org/)).toBeInTheDocument()
  })

  it('keeps balance fetch failures quiet and shows the empty balance state', async () => {
    window.api.unlimitai.getBalance = vi
      .fn()
      .mockRejectedValue(new Error('Failed to get balance: HTTP 401 Unauthorized'))
    useProviderMock.mockReturnValue({
      provider: {
        id: 'unlimitai',
        name: 'UnlimitAI',
        apiKeys: [{ id: 'oauth-1', label: 'OAuth', isEnabled: true }],
        isEnabled: true
      },
      updateProvider: vi.fn(),
      addApiKey: vi.fn(),
      deleteApiKey: vi.fn()
    })
    useProviderAuthConfigMock.mockReturnValue({
      data: {
        type: 'oauth',
        clientId: 'client-id',
        accessToken: 'oauth-access',
        refreshToken: 'oauth-refresh'
      },
      isLoading: false,
      refetch: vi.fn()
    })

    render(<UnlimitAIOauth providerId="unlimitai" />)

    await waitFor(() => {
      expect(window.api.unlimitai.getBalance).toHaveBeenCalledWith('https://open.unlimitai.ai')
    })
    expect(window.toast.error).not.toHaveBeenCalled()
    expect(screen.getByText('-')).toBeInTheDocument()
  })

  it('renders the logged-out card when there is no OAuth token', () => {
    useProviderMock.mockReturnValue({
      provider: {
        id: 'unlimitai',
        name: 'UnlimitAI',
        apiKeys: [],
        isEnabled: true
      },
      updateProvider: vi.fn(),
      addApiKey: vi.fn(),
      deleteApiKey: vi.fn()
    })
    useProviderAuthConfigMock.mockReturnValue({
      data: null,
      isLoading: false,
      refetch: vi.fn()
    })

    render(<UnlimitAIOauth providerId="unlimitai" />)

    const loginButton = screen.getByRole('button', { name: /UnlimitAI|授权/i })
    const tagline = screen.getByText(/登录后即可使用所有模型服务|all model services/i)

    expect(loginButton).toBeInTheDocument()
    expect(screen.getByTestId('unlimitai-avatar')).toBeInTheDocument()
    expect(tagline.compareDocumentPosition(loginButton) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('logs out and removes every OAuth-labelled key after confirmation', async () => {
    const deleteApiKey = vi.fn().mockResolvedValue(undefined)
    const refetchAuthConfig = vi.fn().mockResolvedValue(undefined)

    useProviderMock.mockReturnValue({
      provider: {
        id: 'unlimitai',
        name: 'UnlimitAI',
        apiKeys: [
          { id: 'oauth-1', label: 'OAuth', isEnabled: true },
          { id: 'oauth-2', label: 'OAuth', isEnabled: true },
          { id: 'manual-1', label: 'Manual', isEnabled: true }
        ],
        isEnabled: true
      },
      updateProvider: vi.fn(),
      addApiKey: vi.fn(),
      deleteApiKey
    })
    useProviderAuthConfigMock.mockReturnValue({
      data: {
        type: 'oauth',
        clientId: 'client-id',
        accessToken: 'oauth-access',
        refreshToken: 'oauth-refresh'
      },
      isLoading: false,
      refetch: refetchAuthConfig
    })

    render(<UnlimitAIOauth providerId="unlimitai" />)

    fireEvent.click(screen.getByRole('button', { name: /退出登录|Logout/i }))

    const options = (window.modal.confirm as ReturnType<typeof vi.fn>).mock.calls[0][0]
    await act(async () => {
      await options.onOk()
    })

    expect(window.api.unlimitai.logout).toHaveBeenCalledWith('https://open.unlimitai.ai')
    expect(refetchAuthConfig).toHaveBeenCalled()
    expect(deleteApiKey).toHaveBeenCalledTimes(2)
    expect(deleteApiKey).toHaveBeenNthCalledWith(1, 'oauth-1')
    expect(deleteApiKey).toHaveBeenNthCalledWith(2, 'oauth-2')
    expect(window.toast.success).toHaveBeenCalled()
    expect(window.toast.warning).not.toHaveBeenCalled()
  })

  it('shows a warning instead of success when OAuth key cleanup partially fails', async () => {
    const deleteApiKey = vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error('delete failed'))
    const refetchAuthConfig = vi.fn().mockResolvedValue(undefined)

    useProviderMock.mockReturnValue({
      provider: {
        id: 'unlimitai',
        name: 'UnlimitAI',
        apiKeys: [
          { id: 'oauth-1', label: 'OAuth', isEnabled: true },
          { id: 'oauth-2', label: 'OAuth', isEnabled: true }
        ],
        isEnabled: true
      },
      updateProvider: vi.fn(),
      addApiKey: vi.fn(),
      deleteApiKey
    })
    useProviderAuthConfigMock.mockReturnValue({
      data: {
        type: 'oauth',
        clientId: 'client-id',
        accessToken: 'oauth-access',
        refreshToken: 'oauth-refresh'
      },
      isLoading: false,
      refetch: refetchAuthConfig
    })

    render(<UnlimitAIOauth providerId="unlimitai" />)

    fireEvent.click(screen.getByRole('button', { name: /退出登录|Logout/i }))

    const options = (window.modal.confirm as ReturnType<typeof vi.fn>).mock.calls[0][0]
    await act(async () => {
      await options.onOk()
    })

    expect(deleteApiKey).toHaveBeenCalledTimes(2)
    expect(window.toast.warning).toHaveBeenCalled()
    expect(window.toast.success).not.toHaveBeenCalled()
  })
})
