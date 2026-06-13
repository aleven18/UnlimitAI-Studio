import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { PersonaSelector } from '../PersonaSelector'

const mockOnSelect = vi.fn()

describe('PersonaSelector', () => {
  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  it('renders 4 persona buttons', () => {
    render(<PersonaSelector activePersonaId="assistant" onSelect={mockOnSelect} />)
    // The 4 personas: 全能助手, 玲珑, 营养师, 健身教练
    expect(screen.getByText('全能助手')).toBeTruthy()
    expect(screen.getByText('玲珑')).toBeTruthy()
    expect(screen.getByText('营养师')).toBeTruthy()
    expect(screen.getByText('健身教练')).toBeTruthy()
  })

  it('renders persona icons', () => {
    render(<PersonaSelector activePersonaId="assistant" onSelect={mockOnSelect} />)
    expect(screen.getByText('🤖')).toBeTruthy()
    expect(screen.getByText('🧹')).toBeTruthy()
    expect(screen.getByText('🥗')).toBeTruthy()
    expect(screen.getByText('💪')).toBeTruthy()
  })

  it('calls onSelect with the correct persona when a button is clicked', () => {
    render(<PersonaSelector activePersonaId="assistant" onSelect={mockOnSelect} />)

    fireEvent.click(screen.getByText('玲珑'))
    expect(mockOnSelect).toHaveBeenCalledTimes(1)
    expect(mockOnSelect).toHaveBeenCalledWith(expect.objectContaining({ id: 'linglong', nameZh: '玲珑' }))
  })

  it('calls onSelect when fitness button is clicked', () => {
    render(<PersonaSelector activePersonaId="assistant" onSelect={mockOnSelect} />)

    fireEvent.click(screen.getByText('健身教练'))
    expect(mockOnSelect).toHaveBeenCalledWith(expect.objectContaining({ id: 'fitness', nameZh: '健身教练' }))
  })

  it('highlights the active persona button', () => {
    const { container } = render(<PersonaSelector activePersonaId="linglong" onSelect={mockOnSelect} />)
    // The linglong button should have bg-primary class
    const buttons = container.querySelectorAll('button')
    const linglongButton = Array.from(buttons).find((btn) => btn.textContent?.includes('玲珑'))
    expect(linglongButton?.className).toContain('bg-primary')
  })
})
