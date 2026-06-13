import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

// Mock the imported modules
vi.mock('@renderer/components/Avatar/ModelAvatar', () => ({
  default: ({ model, size }: any) => (
    <div data-testid="model-avatar" style={{ width: size, height: size }}>
      {model.name.charAt(0)}
    </div>
  )
}))

vi.mock('@renderer/services/ModelService', () => ({
  getModelUniqId: (model: any) => `${model.provider}-${model.id}`
}))

vi.mock('@renderer/utils', () => ({
  matchKeywordsInString: (input: string, target: string) => target.toLowerCase().includes(input.toLowerCase())
}))

vi.mock('@renderer/utils/naming', () => ({
  getFancyProviderName: (provider: any) => provider.name
}))

// Import after mocking
import type { Provider } from '@renderer/types'

import ModelSelector, { modelSelectFilter } from '../ModelSelectorLegacy'

describe('ModelSelector', () => {
  const mockProviders: Provider[] = [
    {
      id: 'openai',
      name: 'OpenAI',
      type: 'openai',
      apiKey: '123',
      apiHost: 'https://api.openai.com',
      models: [
        { id: 'text-embedding-ada-002', name: 'text-embedding-ada-002', provider: 'openai', group: 'embedding' },
        { id: 'gpt-4.1', name: 'GPT-4.1', provider: 'openai', group: 'chat' }
      ]
    },
    {
      id: 'cohere',
      name: 'Cohere',
      type: 'openai',
      apiKey: '123',
      apiHost: 'https://api.cohere.com',
      models: [
        { id: 'embed-english-v3.0', name: 'embed-english-v3.0', provider: 'cohere', group: 'embedding' },
        { id: 'rerank-english-v2.0', name: 'rerank-english-v2.0', provider: 'cohere', group: 'rerank' }
      ]
    },
    {
      id: 'empty-provider',
      name: 'EmptyProvider',
      type: 'openai',
      apiKey: '123',
      apiHost: 'https://api.cohere.com',
      models: []
    }
  ]

  describe('grouped mode (grouped=true)', () => {
    it('should render options with predicate filter and suffix', () => {
      render(<ModelSelector providers={mockProviders} predicate={(model) => model.group === 'embedding'} />)

      const combobox = screen.getByTestId('combobox')
      expect(combobox).toBeInTheDocument()

      // Check for correct models with suffix
      const ada = screen.getByText('text-embedding-ada-002 | OpenAI')
      const cohere = screen.getByText('embed-english-v3.0 | Cohere')
      expect(ada).toBeInTheDocument()
      expect(cohere).toBeInTheDocument()

      // Check that filtered models are not present
      expect(screen.queryByText('GPT-4.1 | OpenAI')).not.toBeInTheDocument()
      expect(screen.queryByText('rerank-english-v2.0 | Cohere')).not.toBeInTheDocument()
    })

    it('should hide suffix when showSuffix is false', () => {
      render(
        <ModelSelector
          providers={mockProviders}
          predicate={(model) => model.group === 'embedding'}
          showSuffix={false}
        />
      )

      const ada = screen.getByText('text-embedding-ada-002')
      expect(ada.textContent).toBe('text-embedding-ada-002')
      expect(ada.textContent).not.toContain(' | OpenAI')
    })

    it('should not render avatars (Combobox does not support custom option content)', () => {
      render(<ModelSelector providers={mockProviders} showAvatar={false} />)
      expect(screen.queryByTestId('model-avatar')).not.toBeInTheDocument()
    })

    it('should not render avatars even when showAvatar is true (Combobox renders plain options)', () => {
      render(<ModelSelector providers={mockProviders} showAvatar={true} />)
      // Combobox renders options as <option> text, no custom content like avatars
      expect(screen.queryByTestId('model-avatar')).not.toBeInTheDocument()
    })
  })

  describe('flat mode (grouped=false)', () => {
    it('should render flat options and apply predicate', () => {
      render(
        <ModelSelector providers={mockProviders} predicate={(model) => model.group === 'embedding'} grouped={false} />
      )

      // Both grouped and flat mode render as Combobox (flat <select>)
      const ada = screen.getByText('text-embedding-ada-002 | OpenAI')
      const cohere = screen.getByText('embed-english-v3.0 | Cohere')
      expect(ada).toBeInTheDocument()
      expect(cohere).toBeInTheDocument()

      // Check that filtered models are not present
      expect(screen.queryByText('GPT-4.1 | OpenAI')).not.toBeInTheDocument()
      expect(screen.queryByText('rerank-english-v2.0 | Cohere')).not.toBeInTheDocument()
    })

    it('should hide suffix when showSuffix is false', () => {
      render(<ModelSelector providers={mockProviders} grouped={false} showSuffix={false} />)

      const gpt4 = screen.getByText('GPT-4.1')
      expect(gpt4.textContent).toBe('GPT-4.1')
      expect(gpt4.textContent).not.toContain(' | OpenAI')
    })
  })

  describe('edge cases', () => {
    it('should handle empty providers array', () => {
      render(<ModelSelector providers={[]} />)
      const combobox = screen.getByTestId('combobox')
      // Only placeholder option
      expect(combobox.querySelectorAll('option')).toHaveLength(1)
    })

    it('should handle undefined providers', () => {
      render(<ModelSelector providers={undefined} />)
      const combobox = screen.getByTestId('combobox')
      // Only placeholder option
      expect(combobox.querySelectorAll('option')).toHaveLength(1)
    })
  })

  describe('modelSelectFilter function', () => {
    it('should filter by provider name in title', () => {
      const mockOption = {
        title: 'GPT-4.1 | OpenAI',
        value: 'openai-gpt-4.1'
      }
      expect(modelSelectFilter('openai', mockOption)).toBe(true)
    })

    it('should filter by model name in title', () => {
      const mockOption = {
        title: 'embed-english-v3.0 | Cohere',
        value: 'cohere-embed-english-v3.0'
      }
      expect(modelSelectFilter('english', mockOption)).toBe(true)
    })

    it('should filter by value if title is not present', () => {
      const mockOption = {
        value: 'openai-gpt-4.1'
      }
      expect(modelSelectFilter('gpt', mockOption)).toBe(true)
    })

    it('should return false for no match', () => {
      const mockOption = {
        title: 'GPT-4.1 | OpenAI',
        value: 'openai-gpt-4.1'
      }
      expect(modelSelectFilter('nonexistent', mockOption)).toBe(false)
    })
  })

  describe('integration', () => {
    it('should render all models in combobox', () => {
      render(<ModelSelector providers={mockProviders} />)

      // All 4 models should be present as options
      expect(screen.getByText('GPT-4.1 | OpenAI')).toBeInTheDocument()
      expect(screen.getByText('text-embedding-ada-002 | OpenAI')).toBeInTheDocument()
      expect(screen.getByText('embed-english-v3.0 | Cohere')).toBeInTheDocument()
      expect(screen.getByText('rerank-english-v2.0 | Cohere')).toBeInTheDocument()
    })
  })
})
