/**
 * Tests for LoadingSkeleton component.
 *
 * Covers rendering: dot elements, loading text, and container structure.
 */

import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

// ─── Mock framer-motion ────────────────────────────────────────

vi.mock('framer-motion', () => {
  const React = require('react')
  return {
    motion: new Proxy(
      {},
      {
        get: (_target: any, prop: string) => {
          return ({ ref, ...props }: any) => React.createElement(prop, { ...props, ref })
        }
      }
    )
  }
})

// ─── Import after mocks ────────────────────────────────────────

import { LoadingSkeleton } from '../LoadingSkeleton'

// ─── Tests ─────────────────────────────────────────────────────

describe('LoadingSkeleton', () => {
  afterEach(() => {
    cleanup()
  })

  it('renders without crashing', () => {
    const { container } = render(<LoadingSkeleton />)
    expect(container).toBeTruthy()
  })

  it('renders the loading text', () => {
    render(<LoadingSkeleton />)
    expect(screen.getByText('Loading 3D Scene...')).toBeTruthy()
  })

  it('renders three animated dots', () => {
    const { container } = render(<LoadingSkeleton />)
    // framer-motion mock renders motion.div as <div>
    const dots = container.querySelectorAll('div.rounded-full')
    expect(dots.length).toBe(3)
  })

  it('has dark mode classes on outer container', () => {
    const { container } = render(<LoadingSkeleton />)
    const outer = container.firstChild as HTMLElement
    expect(outer.className).toContain('dark:bg-black/20')
  })
})
