import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { ClickableFilePath } from '../MessageAgentTools/ClickableFilePath'

const mockOpenPath = vi.fn().mockResolvedValue(undefined)
const mockShowInFolder = vi.fn().mockResolvedValue(undefined)

vi.stubGlobal('api', {
  file: {
    openPath: mockOpenPath,
    showInFolder: mockShowInFolder,
    read: vi.fn(),
    writeWithId: vi.fn()
  }
})

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => {
      const map: Record<string, string> = {
        'chat.input.tools.open_file': 'Open File',
        'chat.input.tools.reveal_in_finder': 'Reveal in Finder'
      }
      return map[key] ?? key
    }
  })
}))

vi.mock('@renderer/hooks/useExternalApps', () => ({
  useExternalApps: () => ({
    data: [
      { id: 'vscode', name: 'Visual Studio Code', protocol: 'vscode://', tags: ['code-editor'], path: '/app/vscode' },
      { id: 'cursor', name: 'Cursor', protocol: 'cursor://', tags: ['code-editor'], path: '/app/cursor' }
    ]
  })
}))

vi.mock('@renderer/utils/editorUtils', () => ({
  getEditorIcon: ({ id }: { id: string }) => <span data-testid={`${id}-icon`} />,
  buildEditorUrl: (app: { protocol: string }, path: string) =>
    `${app.protocol}file/${path.split('/').map(encodeURIComponent).join('/')}?windowId=_blank`
}))

describe('ClickableFilePath', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('should render the path as text', () => {
    render(<ClickableFilePath path="/Users/foo/bar.tsx" />)
    // Path appears both in the link span and inside the Tooltip mock content
    const elements = screen.getAllByText('/Users/foo/bar.tsx')
    expect(elements.length).toBeGreaterThanOrEqual(1)
  })

  it('should render displayName when provided', () => {
    render(<ClickableFilePath path="/Users/foo/bar.tsx" displayName="bar.tsx" />)
    // The link text shows the displayName
    expect(screen.getByRole('link')).toHaveTextContent('bar.tsx')
    // The full path is still in the Tooltip mock content, so we only check
    // that the visible link text is the displayName
  })

  it('should call openPath on click', () => {
    render(<ClickableFilePath path="/Users/foo/bar.tsx" />)
    // Use the element with role="link" to avoid ambiguity with tooltip content
    const link = screen.getByRole('link')
    fireEvent.click(link)
    expect(mockOpenPath).toHaveBeenCalledWith('/Users/foo/bar.tsx')
  })

  it('should have clickable styling', () => {
    render(<ClickableFilePath path="/tmp/test.ts" />)
    const link = screen.getByRole('link')
    expect(link).toHaveClass('cursor-pointer')
    expect(link).toHaveStyle({ color: 'var(--color-link)' })
  })

  it('should render ellipsis dropdown trigger (MoreHorizontal)', () => {
    render(<ClickableFilePath path="/tmp/test.ts" />)
    // lucide-react MoreHorizontal renders an <svg> element
    expect(document.querySelector('svg')).toBeInTheDocument()
  })

  it('should have role="link" and tabIndex for keyboard accessibility', () => {
    render(<ClickableFilePath path="/tmp/test.ts" />)
    const link = screen.getByRole('link')
    expect(link).toHaveAttribute('role', 'link')
    expect(link).toHaveAttribute('tabindex', '0')
  })

  it('should call openPath on Enter key', () => {
    render(<ClickableFilePath path="/Users/foo/bar.tsx" />)
    const link = screen.getByRole('link')
    fireEvent.keyDown(link, { key: 'Enter' })
    expect(mockOpenPath).toHaveBeenCalledWith('/Users/foo/bar.tsx')
  })

  it('should call openPath on Space key', () => {
    render(<ClickableFilePath path="/Users/foo/bar.tsx" />)
    const link = screen.getByRole('link')
    fireEvent.keyDown(link, { key: ' ' })
    expect(mockOpenPath).toHaveBeenCalledWith('/Users/foo/bar.tsx')
  })
})
