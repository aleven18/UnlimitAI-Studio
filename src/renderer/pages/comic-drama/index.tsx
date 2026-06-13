import type { FC } from 'react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { loggerService } from '@logger'
import type { ShotType, StoryboardPanel } from '@shared/data/types/comicDrama'
import { useScriptGeneration } from './hooks/useScriptGeneration'
import {
  useComicCharacters,
  useComicProjects,
  useComicStylePresets,
  useCreateComicProject,
  useDeleteComicProject
} from './hooks/useComicDramaData'
import ScriptEditor from './ScriptEditor'
import CharacterBible from './CharacterBible'
import BatchGenerator from './BatchGenerator'
import BatchProduction from './BatchProduction'
import PanelEditor from './PanelEditor'
import TimelineEditor from './TimelineEditor'
import QuickGenerate from './QuickGenerate'
import TemplateGallery from './TemplateGallery'
import ComicReader from './ComicReader'
import CreatorDashboard from './CreatorDashboard'
import type { StoryTemplate } from './TemplateGallery'

const logger = loggerService.withContext('ComicDramaPage')

type TabKey =
  | 'projects'
  | 'quick'
  | 'templates'
  | 'editor'
  | 'characters'
  | 'batch'
  | 'batchProduction'
  | 'panel'
  | 'timeline'
  | 'reader'
  | 'dashboard'

const ComicDramaPage: FC = () => {
  const { t } = useTranslation()
  const [activeTab, setActiveTab] = useState<TabKey>('quick')

  // ---- Real data from backend ----
  const { projects, isLoading: isProjectsLoading } = useComicProjects()
  const { createProject, isCreating: isCreatingProject } = useCreateComicProject()
  const { deleteProject } = useDeleteComicProject()

  // Selected project id — derived from first project or null
  const activeProjectId = projects.length > 0 ? projects[0].id : null

  const { characters: dbCharacters } = useComicCharacters(activeProjectId)
  // Fetch style presets into SWR cache (consumed by QuickGenerate via shared cache)
  useComicStylePresets()

  // ---- Script generation (local pipeline state) ----
  const scriptGen = useScriptGeneration()

  // Template pre-fill state
  const [templateInput, setTemplateInput] = useState<string | undefined>(undefined)

  const handleUseTemplate = (tpl: StoryTemplate) => {
    setTemplateInput(tpl.promptHint)
    setActiveTab('quick')
  }

  const handleNavigate = (tab: string) => {
    setActiveTab(tab as TabKey)
  }

  const handleCreateProject = async () => {
    try {
      await createProject({ name: t('comicDrama.projects.untitled', '未命名项目') })
    } catch (err) {
      logger.error('Failed to create project', err as Error)
    }
  }

  const handleDeleteProject = async (id: string) => {
    try {
      await deleteProject(id)
    } catch (err) {
      logger.error('Failed to delete project', err as Error, { id })
    }
  }

  // Derive panels for BatchGenerator (SimplePanel[] with id) and PanelEditor/TimelineEditor (StoryboardPanel[])
  const batchPanelsForBatchGen = scriptGen.panels.map((p, idx) => ({
    id: p.id ?? `panel-${idx}`,
    sequence: idx + 1,
    sceneDescription: p.sceneDescription,
    characters: [] as Array<{ characterId: string; action?: string; expression?: string; position?: string }>,
    dialogue: (p.dialogue ?? []).map((d) => ({
      characterId: d.speaker,
      text: d.text,
      bubbleType: 'speech' as const
    })),
    shotType: (p.shotType as ShotType | null | undefined) ?? null,
    emotion: p.emotion ?? null
  }))

  const storyboardPanels: StoryboardPanel[] = batchPanelsForBatchGen.map(
    ({ sceneDescription, characters, dialogue, shotType, emotion }, idx) => ({
      sequence: idx + 1,
      sceneDescription,
      characters,
      dialogue,
      shotType,
      emotion
    })
  )

  // Adapt DB characters to CharacterProfile shape for CharacterBible
  const characterProfiles =
    dbCharacters.length > 0
      ? dbCharacters.map((c) => ({
          name: c.name,
          description: c.description ?? '',
          personality: c.personality,
          features: c.featuresJson
        }))
      : scriptGen.characters.map((c) => ({
          name: c.name,
          description: c.description ?? '',
          personality: null as string | null,
          features: c.traits ?? []
        }))

  const tabs: { key: TabKey; label: string }[] = [
    { key: 'projects', label: t('comicDrama.tabs.projects') },
    { key: 'quick', label: t('comicDrama.tabs.quick') },
    { key: 'templates', label: t('comicDrama.tabs.templates') },
    { key: 'editor', label: t('comicDrama.tabs.editor') },
    { key: 'characters', label: t('comicDrama.tabs.characters') },
    { key: 'batch', label: t('comicDrama.tabs.batch') },
    { key: 'batchProduction', label: t('comicDrama.tabs.batchProduction') },
    { key: 'panel', label: t('comicDrama.tabs.panel') },
    { key: 'timeline', label: t('comicDrama.tabs.timeline') },
    { key: 'reader', label: t('comicDrama.tabs.reader') },
    { key: 'dashboard', label: t('comicDrama.tabs.dashboard') }
  ]

  return (
    <div className="flex h-full flex-col">
      {/* Header */}
      <div className="flex items-center justify-between border-b px-6 py-4">
        <h1 className="font-semibold text-lg">{t('comicDrama.title')}</h1>
      </div>

      {/* Tab bar */}
      <div className="flex gap-1 overflow-x-auto border-b px-6">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            className={`shrink-0 px-4 py-2 font-medium text-sm transition-colors ${
              activeTab === tab.key ? 'border-blue-500 border-b-2 text-blue-600' : 'text-gray-500 hover:text-gray-700'
            }`}
            onClick={() => setActiveTab(tab.key)}>
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab content */}
      <div className="flex-1 overflow-auto">
        {activeTab === 'projects' && (
          <div className="p-6">
            {isProjectsLoading ? (
              <div className="flex items-center justify-center py-20 text-gray-400">
                {t('comicDrama.projects.loading', '加载中…')}
              </div>
            ) : projects.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-gray-400">
                <p>{t('comicDrama.projects.empty')}</p>
                <button
                  className="mt-4 rounded-lg bg-blue-500 px-4 py-2 text-sm text-white hover:bg-blue-600"
                  onClick={handleCreateProject}
                  disabled={isCreatingProject}>
                  {isCreatingProject
                    ? t('comicDrama.projects.creating', '创建中…')
                    : t('comicDrama.projects.create', '新建项目')}
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex justify-end">
                  <button
                    className="rounded-lg bg-blue-500 px-4 py-2 text-sm text-white hover:bg-blue-600"
                    onClick={handleCreateProject}
                    disabled={isCreatingProject}>
                    {t('comicDrama.projects.create', '新建项目')}
                  </button>
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {projects.map((project) => (
                    <div key={project.id} className="rounded-lg border p-4 transition-shadow hover:shadow-md">
                      <div className="flex items-start justify-between">
                        <h3 className="font-medium">{project.name}</h3>
                        <button
                          className="text-gray-400 text-xs hover:text-red-500"
                          onClick={() => handleDeleteProject(project.id)}>
                          ✕
                        </button>
                      </div>
                      <p className="mt-1 text-gray-500 text-sm">{new Date(project.createdAt).toLocaleDateString()}</p>
                      <span className="mt-2 inline-block rounded-full bg-gray-100 px-2 py-0.5 text-gray-600 text-xs">
                        {project.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'quick' && <QuickGenerate initialInput={templateInput} onNavigate={handleNavigate} />}

        {activeTab === 'templates' && <TemplateGallery onUseTemplate={handleUseTemplate} />}

        {activeTab === 'editor' && <ScriptEditor {...scriptGen} />}

        {activeTab === 'characters' && (
          <CharacterBible
            projectId={activeProjectId ?? 'default'}
            characters={characterProfiles}
            onCharactersChange={(_updated) => {
              // Characters are now sourced from the DB via useComicCharacters;
              // local edits are handled inside CharacterBible through DB mutations.
            }}
          />
        )}

        {activeTab === 'batch' && <BatchGenerator panels={batchPanelsForBatchGen} characters={characterProfiles} />}

        {activeTab === 'batchProduction' && <BatchProduction />}

        {activeTab === 'panel' && (
          <PanelEditor
            panels={storyboardPanels}
            panelImages={new Map(storyboardPanels.map((_p, idx) => [idx, ''] as [number, string]))}
          />
        )}

        {activeTab === 'timeline' && (
          <TimelineEditor
            panels={storyboardPanels}
            panelImages={new Map(storyboardPanels.map((_p, idx) => [idx, ''] as [number, string]))}
          />
        )}

        {activeTab === 'reader' && <ComicReader />}

        {activeTab === 'dashboard' && <CreatorDashboard />}
      </div>
    </div>
  )
}

export default ComicDramaPage
