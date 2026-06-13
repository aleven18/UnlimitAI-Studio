/**
 * @file Storyboard Splitter — flattens a ScriptContent hierarchy into a
 * sequential list of StoryboardPanel objects.
 *
 * Pure logic transformation, no LLM call.
 */

import { loggerService } from '@logger'
import type { ScriptContent, ScriptPanel, StoryboardPanel } from '@shared/data/types/comicDrama'

const logger = loggerService.withContext('StoryboardSplitter')

/**
 * Flatten a {@link ScriptContent} into an ordered list of {@link StoryboardPanel}.
 *
 * Each panel receives a zero-based `sequence` number reflecting its position
 * across the entire script (act → scene → panel order).
 *
 * @param script The structured script produced by the script generator
 * @returns Flat, sequentially-indexed panel list
 */
export function splitStoryboard(script: ScriptContent): StoryboardPanel[] {
  const panels: StoryboardPanel[] = []

  try {
    let sequence = 0

    for (const act of script.acts) {
      for (const scene of act.scenes) {
        const settingPrefix = scene.setting ? `${scene.setting}. ` : ''

        for (const panel of scene.panels) {
          const storyboardPanel = buildPanel(panel, settingPrefix, sequence)
          panels.push(storyboardPanel)
          sequence++
        }
      }
    }

    logger.info('Storyboard split complete', { panelCount: panels.length })
    return panels
  } catch (error) {
    logger.error('Storyboard split failed', error as Error)
    throw error
  }
}

/**
 * Convert a single hierarchical panel into a flat StoryboardPanel.
 */
function buildPanel(panel: ScriptPanel, sceneSetting: string, sequence: number): StoryboardPanel {
  return {
    sequence,
    sceneDescription: `${sceneSetting}${panel.description}`,
    characters: panel.characters,
    dialogue: panel.dialogue,
    shotType: panel.shotType ?? null,
    emotion: panel.emotion ?? null
  }
}
