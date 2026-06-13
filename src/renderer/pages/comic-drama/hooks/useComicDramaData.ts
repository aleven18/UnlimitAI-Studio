/**
 * @file Data hooks for the comic-drama module.
 *
 * Wraps useQuery / useMutation calls for projects, characters, panels,
 * and style presets.  All hooks follow the same pattern as other modules
 * (knowledge, paintings, …) in the codebase.
 */
import { useMutation, useQuery } from '@data/hooks/useDataApi'
import { loggerService } from '@logger'
import type { ComicCharacter, ComicPanel, ComicProject, ComicStylePreset } from '@shared/data/types/comicDrama'
import { useCallback, useMemo } from 'react'

const logger = loggerService.withContext('useComicDramaData')

// ---------------------------------------------------------------------------
// Projects
// ---------------------------------------------------------------------------

export function useComicProjects() {
  const { data, isLoading, error, refetch } = useQuery('/comic-projects')

  const projects = useMemo<ComicProject[]>(() => data?.items ?? [], [data])

  return { projects, isLoading, error, refetch }
}

export function useCreateComicProject() {
  const { trigger, isLoading, error } = useMutation('POST', '/comic-projects', {
    refresh: ['/comic-projects']
  })

  const createProject = useCallback(
    async (body: { name: string; genre?: string; stylePresetId?: string }) => {
      try {
        return await trigger({ body })
      } catch (err) {
        logger.error('Failed to create project', err as Error)
        throw err
      }
    },
    [trigger]
  )

  return { createProject, isCreating: isLoading, error }
}

export function useDeleteComicProject() {
  const { trigger, isLoading, error } = useMutation('DELETE', '/comic-projects/:id', {
    refresh: ['/comic-projects']
  })

  const deleteProject = useCallback(
    async (id: string) => {
      try {
        await trigger({ params: { id } })
      } catch (err) {
        logger.error('Failed to delete project', err as Error, { id })
        throw err
      }
    },
    [trigger]
  )

  return { deleteProject, isDeleting: isLoading, error }
}

// ---------------------------------------------------------------------------
// Characters (scoped to a project)
// ---------------------------------------------------------------------------

export function useComicCharacters(projectId: string | null) {
  const { data, isLoading, error, refetch } = useQuery('/comic-projects/:projectId/characters', {
    params: { projectId: projectId! },
    enabled: !!projectId
  })

  const characters = useMemo<ComicCharacter[]>(() => data?.items ?? [], [data])

  return { characters, isLoading, error, refetch }
}

export function useCreateComicCharacter(projectId: string | null) {
  const { trigger, isLoading, error } = useMutation('POST', '/comic-projects/:projectId/characters', {
    refresh: ['/comic-projects/:projectId/characters']
  })

  const createCharacter = useCallback(
    async (body: {
      name: string
      description?: string
      personality?: string
      featuresJson?: string[]
      voiceId?: string
      referenceImageIds?: string[]
    }) => {
      if (!projectId) throw new Error('No project selected')
      try {
        return await trigger({ params: { projectId }, body })
      } catch (err) {
        logger.error('Failed to create character', err as Error)
        throw err
      }
    },
    [projectId, trigger]
  )

  return { createCharacter, isCreating: isLoading, error }
}

export function useDeleteComicCharacter(projectId: string | null) {
  const { trigger, isLoading, error } = useMutation('DELETE', '/comic-projects/:projectId/characters/:id', {
    refresh: ['/comic-projects/:projectId/characters']
  })

  const deleteCharacter = useCallback(
    async (characterId: string) => {
      if (!projectId) throw new Error('No project selected')
      try {
        await trigger({ params: { projectId, id: characterId } })
      } catch (err) {
        logger.error('Failed to delete character', err as Error, { characterId })
        throw err
      }
    },
    [projectId, trigger]
  )

  return { deleteCharacter, isDeleting: isLoading, error }
}

// ---------------------------------------------------------------------------
// Panels (scoped to a project)
// ---------------------------------------------------------------------------

export function useComicPanels(projectId: string | null) {
  const { data, isLoading, error, refetch } = useQuery('/comic-projects/:projectId/panels', {
    params: { projectId: projectId! },
    enabled: !!projectId
  })

  const panels = useMemo<ComicPanel[]>(() => data?.items ?? [], [data])

  return { panels, isLoading, error, refetch }
}

// ---------------------------------------------------------------------------
// Style Presets (global — not scoped to a project)
// ---------------------------------------------------------------------------

export function useComicStylePresets() {
  const { data, isLoading, error, refetch } = useQuery('/comic-style-presets')

  const stylePresets = useMemo<ComicStylePreset[]>(() => data?.items ?? [], [data])

  return { stylePresets, isLoading, error, refetch }
}
