import { Badge, Button, Select, Textarea } from '@cherrystudio/ui'
import type { FC } from 'react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import CharacterCard from './components/CharacterCard'
import PanelCard from './components/PanelCard'
import PromptWorkbench from './components/PromptWorkbench'
import VersionDiff from './components/VersionDiff'
import type { useScriptGeneration } from './hooks/useScriptGeneration'

interface ScriptEditorProps
  extends Pick<
    ReturnType<typeof useScriptGeneration>,
    | 'script'
    | 'panels'
    | 'characters'
    | 'isGenerating'
    | 'error'
    | 'progress'
    | 'generate'
    | 'setScript'
    | 'setStyle'
    | 'style'
  > {}

/** Style options for comic drama generation */
const STYLE_OPTIONS = [
  { value: 'manga', label: 'comicDrama.styles.manga' },
  { value: 'anime', label: 'comicDrama.styles.anime' },
  { value: 'realistic', label: 'comicDrama.styles.realistic' },
  { value: 'watercolor', label: 'comicDrama.styles.watercolor' },
  { value: 'sketch', label: 'comicDrama.styles.sketch' },
  { value: 'cartoon', label: 'comicDrama.styles.cartoon' }
]

const ScriptEditor: FC<ScriptEditorProps> = ({
  script,
  panels,
  characters,
  isGenerating,
  error,
  progress,
  generate,
  setScript,
  setStyle,
  style
}) => {
  const { t } = useTranslation()
  const [showVersionDiff, setShowVersionDiff] = useState(false)
  const [showPromptWorkbench, setShowPromptWorkbench] = useState(false)

  return (
    <div className="flex h-full flex-col">
      {/* Input area */}
      <div className="border-b p-6">
        <div className="mb-4">
          <label className="mb-1 block font-medium text-gray-700 text-sm">{t('comicDrama.editor.scriptInput')}</label>
          <Textarea
            value={script}
            onChange={(e) => setScript(e.target.value)}
            placeholder={t('comicDrama.editor.scriptPlaceholder')}
            className="min-h-[120px] w-full resize-y"
          />
        </div>

        <div className="mb-4 flex items-center gap-4">
          <div className="flex items-center gap-2">
            <label className="font-medium text-gray-700 text-sm">{t('comicDrama.editor.style')}</label>
            <Select value={style} onValueChange={(val) => setStyle(val)}>
              {STYLE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {t(opt.label)}
                </option>
              ))}
            </Select>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <Button onClick={generate} disabled={isGenerating || !script.trim()}>
            {isGenerating ? t('comicDrama.editor.generating') : t('comicDrama.editor.generate')}
          </Button>

          <Button variant="outline" onClick={() => setShowVersionDiff(true)}>
            {t('comicDrama.editor.versionDiff', '版本对比')}
          </Button>

          <Button variant="outline" onClick={() => setShowPromptWorkbench((v) => !v)}>
            {t('comicDrama.editor.promptWorkbench', 'Prompt 工作台')}
          </Button>

          {isGenerating && (
            <span className="text-gray-500 text-sm">{t('comicDrama.editor.progress', { step: progress })}</span>
          )}
        </div>

        {error && <div className="mt-3 rounded-md bg-red-50 p-3 text-red-600 text-sm">{error}</div>}
      </div>

      {/* Results area */}
      <div className="flex-1 overflow-auto p-6">
        {/* Character list */}
        {characters.length > 0 && (
          <section className="mb-8">
            <h2 className="mb-4 font-semibold text-base">{t('comicDrama.editor.characters')}</h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {characters.map((char, idx) => (
                <CharacterCard key={char.name ?? idx} character={char} />
              ))}
            </div>
          </section>
        )}

        {/* Panel grid */}
        {panels.length > 0 && (
          <section>
            <h2 className="mb-4 font-semibold text-base">{t('comicDrama.editor.panels')}</h2>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {panels.map((panel, idx) => (
                <PanelCard key={panel.id ?? idx} panel={panel} sequence={idx + 1} />
              ))}
            </div>
          </section>
        )}

        {!isGenerating && panels.length === 0 && characters.length === 0 && (
          <div className="flex flex-col items-center justify-center py-16 text-gray-400">
            <p>{t('comicDrama.editor.empty')}</p>
          </div>
        )}
      </div>

      {/* Prompt Workbench (collapsible below results) */}
      {showPromptWorkbench && (
        <div className="border-t">
          <PromptWorkbench positivePrompt={script} onPositiveChange={(v) => setScript(v)} />
        </div>
      )}

      {/* Version Diff modal */}
      <VersionDiff open={showVersionDiff} onClose={() => setShowVersionDiff(false)} />
    </div>
  )
}

export default ScriptEditor
