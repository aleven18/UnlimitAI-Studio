/**
 * @file Project Service — CRUD operations for comic projects and version snapshots.
 *
 * Routes all persistence through `dataApiService` (IPC → main-process
 * DataApi handler). Version snapshots are kept in localStorage for the
 * Phase 1 simplified implementation.
 */

import { dataApiService } from '@data/DataApiService'
import { loggerService } from '@logger'
import type { ComicProject } from '@shared/data/types/comicDrama'

const logger = loggerService.withContext('ProjectService')

// ---------------------------------------------------------------------------
// Version snapshot types
// ---------------------------------------------------------------------------

export interface ProjectVersion {
  id: string
  projectId: string
  snapshot: ComicProject
  label?: string
  createdAt: number
}

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

const VERSIONS_KEY = 'comic-project-versions'

function loadVersions(): ProjectVersion[] {
  try {
    const raw = localStorage.getItem(VERSIONS_KEY)
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

function persistVersions(versions: ProjectVersion[]): void {
  localStorage.setItem(VERSIONS_KEY, JSON.stringify(versions))
}

// ---------------------------------------------------------------------------
// Public API — Project CRUD
// ---------------------------------------------------------------------------

/** Create a new comic project. */
export async function createProject(name: string, genre: string): Promise<ComicProject> {
  logger.info('Creating project', { name, genre })

  const project = await dataApiService.post('/comic-projects', {
    body: { name, genre }
  })

  logger.info('Project created', { id: project.id, name })
  return project
}

/** Get a project by id. */
export async function getProject(projectId: string): Promise<ComicProject | null> {
  try {
    const project = await dataApiService.get(`/comic-projects/${projectId}`)
    return project
  } catch (error) {
    logger.warn('Failed to get project', error as Error)
    return null
  }
}

/** List all projects (first page, up to 100). */
export async function listProjects(): Promise<ComicProject[]> {
  const result = await dataApiService.get('/comic-projects', {
    query: { page: 1, limit: 100 }
  })
  return result.items
}

/** Update a project with partial fields. */
export async function updateProject(
  projectId: string,
  updates: Partial<Pick<ComicProject, 'name' | 'genre' | 'stylePresetId' | 'status' | 'scriptId'>>
): Promise<ComicProject> {
  logger.info('Updating project', { projectId, fields: Object.keys(updates) })

  const project = await dataApiService.patch(`/comic-projects/${projectId}`, {
    body: updates
  })

  logger.info('Project updated', { projectId })
  return project
}

/** Delete a project by id. */
export async function deleteProject(projectId: string): Promise<void> {
  logger.info('Deleting project', { projectId })

  await dataApiService.delete(`/comic-projects/${projectId}`)

  // Also remove any stored version snapshots for this project
  const versions = loadVersions().filter((v) => v.projectId !== projectId)
  persistVersions(versions)

  logger.info('Project deleted', { projectId })
}

// ---------------------------------------------------------------------------
// Public API — Version snapshots
// ---------------------------------------------------------------------------

/** Save a version snapshot of the current project state. */
export async function saveVersion(projectId: string, label?: string): Promise<ProjectVersion> {
  logger.info('Saving version snapshot', { projectId, label })

  const project = await getProject(projectId)
  if (!project) {
    throw new Error(`Project ${projectId} not found`)
  }

  const version: ProjectVersion = {
    id: crypto.randomUUID(),
    projectId,
    snapshot: { ...project },
    label: label ?? `Auto-save ${new Date().toLocaleString()}`,
    createdAt: Date.now()
  }

  const versions = loadVersions()
  versions.push(version)

  // Keep at most 50 versions per project
  const projectVersions = versions.filter((v) => v.projectId === projectId)
  if (projectVersions.length > 50) {
    const toRemove = projectVersions.sort((a, b) => a.createdAt - b.createdAt).slice(0, projectVersions.length - 50)
    const removeIds = new Set(toRemove.map((v) => v.id))
    const trimmed = versions.filter((v) => !removeIds.has(v.id))
    persistVersions(trimmed)
  } else {
    persistVersions(versions)
  }

  logger.info('Version saved', { versionId: version.id, label: version.label })
  return version
}

/** Get version history for a project. */
export async function getVersionHistory(projectId: string): Promise<ProjectVersion[]> {
  return loadVersions()
    .filter((v) => v.projectId === projectId)
    .sort((a, b) => b.createdAt - a.createdAt)
}

/** Restore a project to a specific version snapshot. */
export async function restoreVersion(projectId: string, versionId: string): Promise<ComicProject> {
  logger.info('Restoring version', { projectId, versionId })

  const versions = loadVersions()
  const version = versions.find((v) => v.id === versionId && v.projectId === projectId)

  if (!version) {
    throw new Error(`Version ${versionId} not found for project ${projectId}`)
  }

  const restored = await updateProject(projectId, {
    name: version.snapshot.name,
    genre: version.snapshot.genre,
    stylePresetId: version.snapshot.stylePresetId,
    status: version.snapshot.status,
    scriptId: version.snapshot.scriptId
  })

  logger.info('Version restored', { projectId, versionId })
  return restored
}

// ---------------------------------------------------------------------------
// Auto-save (debounced)
// ---------------------------------------------------------------------------

const autoSaveTimers = new Map<string, ReturnType<typeof setTimeout>>()

/**
 * Debounced auto-save. Call this whenever the project changes in the editor.
 * Returns a cancellation function.
 */
export function autoSave(projectId: string, project: ComicProject, delayMs: number = 3000): () => void {
  // Clear any existing timer for this project
  const existing = autoSaveTimers.get(projectId)
  if (existing) {
    clearTimeout(existing)
  }

  const timer = setTimeout(async () => {
    autoSaveTimers.delete(projectId)
    try {
      await updateProject(projectId, {
        name: project.name,
        genre: project.genre,
        stylePresetId: project.stylePresetId,
        status: project.status,
        scriptId: project.scriptId
      })
      logger.debug('Auto-saved project', { projectId })
    } catch (error) {
      logger.error('Auto-save failed', error as Error)
    }
  }, delayMs)

  autoSaveTimers.set(projectId, timer)

  // Return cancel function
  return () => {
    clearTimeout(timer)
    autoSaveTimers.delete(projectId)
  }
}
