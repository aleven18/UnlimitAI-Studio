import { loggerService } from '@logger'
import { BaseEmbeddings } from '@cherrystudio/embedjs-interfaces'

const logger = loggerService.withContext('VoyageEmbeddings')

interface VoyageConfig {
  modelName?: string
  apiKey: string
  outputDimension?: number
  batchSize?: number
}

/**
 * Voyage AI Embeddings via direct REST API.
 * Replaces @langchain/community dependency (21MB) with a lightweight HTTP client.
 */
export class VoyageEmbeddings extends BaseEmbeddings {
  private readonly config: Required<Pick<VoyageConfig, 'apiKey' | 'modelName'>> &
    Pick<VoyageConfig, 'outputDimension' | 'batchSize'>

  constructor(configuration?: VoyageConfig) {
    super()
    if (!configuration?.apiKey) {
      throw new Error('Voyage API key is required')
    }
    this.config = {
      apiKey: configuration.apiKey,
      modelName: configuration.modelName || 'voyage-3',
      outputDimension: configuration.outputDimension,
      batchSize: configuration.batchSize
    }
  }

  override async getDimensions(): Promise<number> {
    return this.config.outputDimension ?? (this.config.modelName === 'voyage-code-2' ? 1536 : 1024)
  }

  override async embedDocuments(texts: string[]): Promise<number[][]> {
    const results: number[][] = []
    const batchSize = this.config.batchSize || 8

    for (let i = 0; i < texts.length; i += batchSize) {
      const batch = texts.slice(i, i + batchSize)
      const response = await this.callApi(batch, 'doc')
      results.push(...response.data.map((d) => d.embedding))
    }

    return results
  }

  override async embedQuery(text: string): Promise<number[]> {
    const response = await this.callApi([text], 'query')
    return response.data[0].embedding
  }

  private async callApi(
    input: string[],
    inputType: 'query' | 'doc'
  ): Promise<{ data: Array<{ embedding: number[] }> }> {
    const body: Record<string, unknown> = {
      input,
      model: this.config.modelName,
      input_type: inputType
    }
    if (this.config.outputDimension) {
      body.output_dimension = this.config.outputDimension
    }

    try {
      const response = await fetch('https://api.voyageai.com/v1/embeddings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.config.apiKey}`
        },
        body: JSON.stringify(body)
      })

      if (!response.ok) {
        const errorText = await response.text().catch(() => 'Unknown error')
        throw new Error(`Voyage API error (${response.status}): ${errorText}`)
      }

      return (await response.json()) as { data: Array<{ embedding: number[] }> }
    } catch (error) {
      logger.error('Voyage embedding failed', error as Error)
      throw new Error('Embedding failed - you may have hit the rate limit or there is an internal error', {
        cause: error
      })
    }
  }
}
