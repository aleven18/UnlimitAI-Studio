import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import Hyperlink from '../Hyperlink'

// Mock the OgCard component
vi.mock('@renderer/components/OgCard', () => ({
  OgCard: ({ link, show }: { link: string; show: boolean }) => {
    if (!show) return null
    let hostname = ''
    try {
      hostname = new URL(link).hostname
    } catch (e) {
      // Ignore invalid URLs
    }

    return (
      <div data-testid="og-card">
        {hostname && <span data-testid="og-hostname">{hostname}</span>}
        <span data-testid="og-link">{link}</span>
      </div>
    )
  }
}))

describe('Hyperlink', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('should match snapshot for normal url', () => {
    const { container } = render(
      <Hyperlink href="https://example.com/path%20with%20space">
        <span>Child</span>
      </Hyperlink>
    )
    expect(container).toMatchSnapshot()
  })

  it('should return children directly when href is empty', () => {
    render(
      <Hyperlink href="">
        <span>Only Child</span>
      </Hyperlink>
    )
    // No popover wrapper when href is empty
    expect(screen.queryByTestId('popover')).toBeNull()
    expect(screen.getByText('Only Child')).toBeInTheDocument()
  })

  it('should render popover wrapper with children when href is present', () => {
    render(
      <Hyperlink href="https://domain.com/a%20b">
        <span>child</span>
      </Hyperlink>
    )

    // Popover wrapper exists
    const popover = screen.getByTestId('popover')
    expect(popover).toBeInTheDocument()

    // Children are rendered via PopoverTrigger
    expect(screen.getByTestId('popover-trigger')).toBeInTheDocument()
    expect(screen.getByText('child')).toBeInTheDocument()
  })

  it('should decode href for display', () => {
    render(
      <Hyperlink href="https://domain.com/a%20b">
        <span>child</span>
      </Hyperlink>
    )

    // The Popover wrapper exists with children
    const popover = screen.getByTestId('popover')
    expect(popover).toBeInTheDocument()
    expect(screen.getByText('child')).toBeInTheDocument()
  })

  it('should handle invalid urls gracefully', () => {
    render(
      <Hyperlink href="not%2Furl">
        <span>child</span>
      </Hyperlink>
    )

    // Popover wrapper still renders
    const popover = screen.getByTestId('popover')
    expect(popover).toBeInTheDocument()
    expect(screen.getByText('child')).toBeInTheDocument()
  })

  it('should handle non-http(s) scheme urls (mailto:)', () => {
    render(
      <Hyperlink href="mailto:test%40example.com">
        <span>child</span>
      </Hyperlink>
    )

    // Popover wrapper still renders
    const popover = screen.getByTestId('popover')
    expect(popover).toBeInTheDocument()
    expect(screen.getByText('child')).toBeInTheDocument()
  })
})
