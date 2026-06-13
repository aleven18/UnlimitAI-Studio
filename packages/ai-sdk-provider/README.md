# @cherrystudio/ai-sdk-provider

UnlimitAI provider bundle for the [Vercel AI SDK](https://ai-sdk.dev/).  
It exposes the UnlimitAI OpenAI-compatible entrypoints and dynamically routes Anthropic and Gemini model ids to their UnlimitAI upstream equivalents.

## Installation

```bash
npm install ai @cherrystudio/ai-sdk-provider @ai-sdk/anthropic @ai-sdk/google @ai-sdk/openai
# or
pnpm add ai @cherrystudio/ai-sdk-provider @ai-sdk/anthropic @ai-sdk/google @ai-sdk/openai
```

> **Note**: This package requires peer dependencies `ai`, `@ai-sdk/anthropic`, `@ai-sdk/google`, and `@ai-sdk/openai` to be installed.

## Usage

```ts
import { createUnlimitAI, unlimitAI } from '@cherrystudio/ai-sdk-provider'

const unlimitAIProvider = createUnlimitAI({
  apiKey: process.env.CHERRYIN_API_KEY,
  // optional overrides:
  // baseURL: 'https://open.unlimitai.net/v1',
  // anthropicBaseURL: 'https://open.unlimitai.net/anthropic',
  // geminiBaseURL: 'https://open.unlimitai.net/gemini/v1beta',
})

// Chat models will auto-route based on the model id prefix:
const openaiModel = unlimitAIProvider.chat('gpt-4o-mini')
const anthropicModel = unlimitAIProvider.chat('claude-3-5-sonnet-latest')
const geminiModel = unlimitAIProvider.chat('gemini-2.0-pro-exp')

const { text } = await openaiModel.invoke('Hello UnlimitAI!')
```

The provider also exposes `completion`, `responses`, `embedding`, `image`, `transcription`, and `speech` helpers aligned with the upstream APIs.

See [AI SDK docs](https://ai-sdk.dev/providers/community-providers/custom-providers) for configuring custom providers.
