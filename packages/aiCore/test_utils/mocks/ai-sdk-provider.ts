/**
 * Mock for @cherrystudio/ai-sdk-provider
 * This mock is used in tests to avoid importing the actual package
 */

export type UnlimitAIProviderSettings = {
  apiKey?: string
  baseURL?: string
}

// oxlint-disable-next-line no-unused-vars
export const createUnlimitAI = (_options?: UnlimitAIProviderSettings) => ({
  // oxlint-disable-next-line no-unused-vars
  languageModel: (_modelId: string) => ({
    specificationVersion: 'v3',
    provider: 'unlimitai',
    modelId: 'mock-model',
    supportedUrls: {},
    doGenerate: async () => ({ text: 'mock response' }),
    doStream: async () => ({ stream: (async function* () {})() })
  }),
  // oxlint-disable-next-line no-unused-vars
  chat: (_modelId: string) => ({
    specificationVersion: 'v3',
    provider: 'unlimitai-chat',
    modelId: 'mock-model',
    supportedUrls: {},
    doGenerate: async () => ({ text: 'mock response' }),
    doStream: async () => ({ stream: (async function* () {})() })
  }),
  // oxlint-disable-next-line no-unused-vars
  textEmbeddingModel: (_modelId: string) => ({
    specificationVersion: 'v3',
    provider: 'unlimitai',
    modelId: 'mock-embedding-model'
  })
})
