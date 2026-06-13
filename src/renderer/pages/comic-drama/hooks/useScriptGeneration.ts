import { loggerService } from '@logger'
import { useCallback, useState } from 'react'

const logger = loggerService.withContext('useScriptGeneration')

// ---------------------------------------------------------------------------
// Types — aligned with the domain pipeline types
// ---------------------------------------------------------------------------

export interface Character {
  name: string
  description?: string
  traits?: string[]
}

export interface Panel {
  id?: string
  sceneDescription: string
  dialogue?: Array<{ speaker: string; text: string }>
  emotion?: string
  shotType?: string
}

export type GenerationProgress =
  | 'idle'
  | 'generating_script'
  | 'splitting_panels'
  | 'extracting_characters'
  | 'compiling_prompts'
  | 'done'

// ---------------------------------------------------------------------------
// Hook
// ---------------------------------------------------------------------------

export function useScriptGeneration() {
  const [script, setScript] = useState('')
  const [style, setStyle] = useState('manga')
  const [panels, setPanels] = useState<Panel[]>([])
  const [characters, setCharacters] = useState<Character[]>([])
  const [isGenerating, setIsGenerating] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [progress, setProgress] = useState<GenerationProgress>('idle')

  /**
   * Run the full generation pipeline:
   * 1. Generate script (placeholder — will call LLM)
   * 2. Split into panels (placeholder — will call storyboardSplitter)
   * 3. Extract characters (placeholder — will call characterExtractor)
   * 4. Compile prompts (placeholder — will build per-panel image prompts)
   */
  const generate = useCallback(async () => {
    if (!script.trim()) return

    setIsGenerating(true)
    setError(null)
    setPanels([])
    setCharacters([])

    try {
      // Step 1: Generate / validate script
      setProgress('generating_script')
      logger.info('Generating script...')
      // TODO: call scriptGenerator LLM endpoint
      await delay(300)

      // Step 2: Split into storyboard panels
      setProgress('splitting_panels')
      logger.info('Splitting storyboard panels...')
      // TODO: call storyboardSplitter
      const placeholderPanels: Panel[] = [
        {
          id: 'panel-1',
          sceneDescription: script.slice(0, 100),
          dialogue: [{ speaker: '角色A', text: '你好！' }],
          emotion: 'neutral',
          shotType: 'medium'
        }
      ]
      await delay(300)

      // Step 3: Extract characters
      setProgress('extracting_characters')
      logger.info('Extracting characters...')
      // TODO: call characterExtractor
      const placeholderCharacters: Character[] = [{ name: '角色A', description: '主角', traits: ['勇敢', '乐观'] }]
      await delay(200)

      // Step 4: Compile prompts
      setProgress('compiling_prompts')
      logger.info('Compiling prompts...')
      // TODO: build per-panel image generation prompts
      await delay(200)

      setPanels(placeholderPanels)
      setCharacters(placeholderCharacters)
      setProgress('done')
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      logger.error(`Generation failed: ${message}`)
      setError(message)
      setProgress('idle')
    } finally {
      setIsGenerating(false)
    }
  }, [script])

  return {
    script,
    setScript,
    style,
    setStyle,
    panels,
    characters,
    isGenerating,
    error,
    progress,
    generate
  } as const
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}
