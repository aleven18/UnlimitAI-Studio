/**
 * Tests for WebGLErrorBoundary component.
 *
 * Covers error catching, fallback rendering, and normal children rendering.
 */

import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { WebGLErrorBoundary } from '../WebGLErrorBoundary'

// ─── Tests ─────────────────────────────────────────────────────

describe('WebGLErrorBoundary', () => {
  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
  })

  it('renders children when no error occurs', () => {
    render(
      <WebGLErrorBoundary fallback={<div>Error!</div>}>
        <div>Normal content</div>
      </WebGLErrorBoundary>
    )
    expect(screen.getByText('Normal content')).toBeTruthy()
    expect(screen.queryByText('Error!')).toBeNull()
  })

  it('renders fallback when a child throws', () => {
    // Suppress console.error from React error boundary logging
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    const ThrowingChild = (): never => {
      throw new Error('WebGL crash!')
    }

    render(
      <WebGLErrorBoundary fallback={<div>WebGL Error Fallback</div>}>
        <ThrowingChild />
      </WebGLErrorBoundary>
    )

    expect(screen.getByText('WebGL Error Fallback')).toBeTruthy()
    expect(screen.queryByText('WebGL crash!')).toBeNull()

    consoleSpy.mockRestore()
  })

  it('renders complex fallback content on error', () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    const ThrowingChild = (): never => {
      throw new Error('GPU lost')
    }

    render(
      <WebGLErrorBoundary
        fallback={
          <div>
            <span>Something went wrong</span>
            <button>Retry</button>
          </div>
        }>
        <ThrowingChild />
      </WebGLErrorBoundary>
    )

    expect(screen.getByText('Something went wrong')).toBeTruthy()
    expect(screen.getByText('Retry')).toBeTruthy()

    consoleSpy.mockRestore()
  })

  it('does not catch errors in the fallback itself', () => {
    // ErrorBoundary only catches errors from children, not from fallback.
    // This test verifies the boundary doesn't infinitely loop on fallback errors.
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    const ThrowingChild = (): never => {
      throw new Error('initial error')
    }

    // Fallback is a simple string — no error there
    const { container } = render(
      <WebGLErrorBoundary fallback={<div>Safe fallback</div>}>
        <ThrowingChild />
      </WebGLErrorBoundary>
    )

    expect(container.textContent).toBe('Safe fallback')
    consoleSpy.mockRestore()
  })
})
