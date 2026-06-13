/**
 * ComicDrama Service — CRUD for comic projects, scripts, characters, panels,
 * and style presets.
 *
 * Follows the same pattern as PaintingService: row → entity mapping via
 * `timestampToISO`, SQLite error handling via `withSqliteErrors`, and
 * offset-based pagination.
 */

import { application } from '@application'
import {
  comicCharacterTable,
  comicPanelTable,
  comicProjectTable,
  comicScriptTable,
  comicStylePresetTable
} from '@data/db/schemas/comicDrama'
import type {
  ComicCharacterRow,
  ComicPanelRow,
  ComicProjectRow,
  ComicScriptRow,
  ComicStylePresetRow,
  NewComicCharacterRow,
  NewComicPanelRow,
  NewComicProjectRow,
  NewComicScriptRow,
  NewComicStylePresetRow
} from '@data/db/schemas/comicDrama'
import { defaultHandlersFor, withSqliteErrors } from '@data/db/sqliteErrors'
import { loggerService } from '@logger'
import { DataApiErrorFactory } from '@shared/data/api'
import type {
  CreateComicCharacterDto,
  CreateComicPanelDto,
  CreateComicProjectDto,
  CreateComicScriptDto,
  CreateComicStylePresetDto,
  ListComicCharactersQuery,
  ListComicPanelsQuery,
  ListComicProjectsQuery,
  ListComicScriptsQuery,
  ListComicStylePresetsQuery,
  UpdateComicCharacterDto,
  UpdateComicPanelDto,
  UpdateComicProjectDto,
  UpdateComicScriptDto,
  UpdateComicStylePresetDto
} from '@shared/data/api/schemas/comicDrama'
import { COMIC_DEFAULT_LIMIT, COMIC_DEFAULT_PAGE, COMIC_MAX_LIMIT } from '@shared/data/api/schemas/comicDrama'
import type {
  ComicCharacter,
  ComicPanel,
  ComicProject,
  ComicScript,
  ComicStylePreset
} from '@shared/data/types/comicDrama'
import { and, asc, desc, eq, sql } from 'drizzle-orm'

import { timestampToISO } from './utils/rowMappers'

const logger = loggerService.withContext('DataApi:ComicDramaService')

// ---------------------------------------------------------------------------
// Row → Entity mappers
// ---------------------------------------------------------------------------

function rowToProject(row: ComicProjectRow): ComicProject {
  return {
    id: row.id,
    name: row.name,
    genre: row.genre ?? undefined,
    stylePresetId: row.stylePresetId ?? undefined,
    status: row.status,
    scriptId: row.scriptId ?? undefined,
    createdAt: timestampToISO(row.createdAt),
    updatedAt: timestampToISO(row.updatedAt)
  }
}

function rowToScript(row: ComicScriptRow): ComicScript {
  return {
    id: row.id,
    projectId: row.projectId,
    title: row.title,
    synopsis: row.synopsis ?? undefined,
    contentJson: row.contentJson ?? '',
    createdAt: timestampToISO(row.createdAt),
    updatedAt: timestampToISO(row.updatedAt)
  }
}

function rowToCharacter(row: ComicCharacterRow, referenceImageIds: string[] = []): ComicCharacter {
  return {
    id: row.id,
    projectId: row.projectId,
    name: row.name,
    description: row.description ?? undefined,
    personality: row.personality ?? undefined,
    featuresJson: row.featuresJson ?? [],
    voiceId: row.voiceId ?? undefined,
    referenceImageIds,
    createdAt: timestampToISO(row.createdAt),
    updatedAt: timestampToISO(row.updatedAt)
  }
}

function rowToPanel(row: ComicPanelRow): ComicPanel {
  return {
    id: row.id,
    projectId: row.projectId,
    scriptId: row.scriptId ?? undefined,
    sequence: row.sequence,
    sceneDescription: row.sceneDescription ?? undefined,
    charactersJson: row.charactersJson ?? [],
    dialogueJson: row.dialogueJson ?? [],
    narration: row.narration ?? undefined,
    shotType: (row.shotType as ComicPanel['shotType']) ?? undefined,
    emotion: row.emotion ?? undefined,
    prompt: row.prompt ?? undefined,
    imageFileId: row.imageFileId ?? undefined,
    createdAt: timestampToISO(row.createdAt),
    updatedAt: timestampToISO(row.updatedAt)
  }
}

function rowToStylePreset(row: ComicStylePresetRow): ComicStylePreset {
  return {
    id: row.id,
    name: row.name,
    description: row.description ?? undefined,
    stylePrompt: row.stylePrompt,
    negativePrompt: row.negativePrompt ?? undefined,
    colorPaletteJson: row.colorPaletteJson ?? undefined,
    forbiddenJson: row.forbiddenJson ?? undefined,
    createdAt: timestampToISO(row.createdAt),
    updatedAt: timestampToISO(row.updatedAt)
  }
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function getDb() {
  return application.get('DbService').getDb()
}

function clampPage(page?: number) {
  return Math.max(page ?? COMIC_DEFAULT_PAGE, 1)
}

function clampLimit(limit?: number) {
  return Math.min(Math.max(limit ?? COMIC_DEFAULT_LIMIT, 1), COMIC_MAX_LIMIT)
}

// ---------------------------------------------------------------------------
// Service class
// ---------------------------------------------------------------------------

class ComicDramaService {
  // ---- Projects ----------------------------------------------------------

  async listProjects(query: ListComicProjectsQuery) {
    const db = getDb()
    const page = clampPage(query.page)
    const limit = clampLimit(query.limit)
    const offset = (page - 1) * limit

    const conditions = []
    if (query.status) {
      conditions.push(eq(comicProjectTable.status, query.status))
    }

    const where = conditions.length > 0 ? and(...conditions) : undefined

    const [rows, countResult] = await Promise.all([
      db
        .select()
        .from(comicProjectTable)
        .where(where)
        .orderBy(desc(comicProjectTable.createdAt))
        .limit(limit)
        .offset(offset),
      db.select({ count: sql<number>`count(*)` }).from(comicProjectTable).where(where)
    ])

    return {
      items: rows.map(rowToProject),
      total: countResult[0]?.count ?? 0,
      page
    }
  }

  async getProjectById(id: string): Promise<ComicProject> {
    const db = getDb()
    const [row] = await db.select().from(comicProjectTable).where(eq(comicProjectTable.id, id)).limit(1)
    if (!row) throw DataApiErrorFactory.notFound('ComicProject', id)
    return rowToProject(row)
  }

  async createProject(dto: CreateComicProjectDto): Promise<ComicProject> {
    const db = getDb()
    const values: NewComicProjectRow = {
      name: dto.name,
      genre: dto.genre,
      stylePresetId: dto.stylePresetId,
      status: dto.status
    }
    const [row] = await withSqliteErrors(
      () => db.insert(comicProjectTable).values(values).returning(),
      defaultHandlersFor('ComicProject', dto.name)
    )
    logger.info('Created comic project', { id: row.id })
    return rowToProject(row)
  }

  async updateProject(id: string, dto: UpdateComicProjectDto): Promise<ComicProject> {
    const db = getDb()
    const existing = await this.getProjectById(id)

    const updates: Partial<NewComicProjectRow> = {}
    if (dto.name !== undefined) updates.name = dto.name
    if (dto.genre !== undefined) updates.genre = dto.genre
    if (dto.stylePresetId !== undefined) updates.stylePresetId = dto.stylePresetId
    if (dto.status !== undefined) updates.status = dto.status
    if (dto.scriptId !== undefined) updates.scriptId = dto.scriptId

    if (Object.keys(updates).length === 0) return existing

    const [row] = await withSqliteErrors(
      () => db.update(comicProjectTable).set(updates).where(eq(comicProjectTable.id, id)).returning(),
      defaultHandlersFor('ComicProject', id)
    )
    if (!row) throw DataApiErrorFactory.notFound('ComicProject', id)
    logger.info('Updated comic project', { id })
    return rowToProject(row)
  }

  async deleteProject(id: string): Promise<void> {
    const db = getDb()
    await this.getProjectById(id)
    await withSqliteErrors(
      () => db.delete(comicProjectTable).where(eq(comicProjectTable.id, id)),
      defaultHandlersFor('ComicProject', id)
    )
    logger.info('Deleted comic project', { id })
  }

  // ---- Scripts -----------------------------------------------------------

  async listScripts(projectId: string, query: ListComicScriptsQuery) {
    const db = getDb()
    const page = clampPage(query.page)
    const limit = clampLimit(query.limit)
    const offset = (page - 1) * limit

    const [rows, countResult] = await Promise.all([
      db
        .select()
        .from(comicScriptTable)
        .where(eq(comicScriptTable.projectId, projectId))
        .orderBy(desc(comicScriptTable.createdAt))
        .limit(limit)
        .offset(offset),
      db
        .select({ count: sql<number>`count(*)` })
        .from(comicScriptTable)
        .where(eq(comicScriptTable.projectId, projectId))
    ])

    return {
      items: rows.map(rowToScript),
      total: countResult[0]?.count ?? 0,
      page
    }
  }

  async getScriptById(projectId: string, id: string): Promise<ComicScript> {
    const db = getDb()
    const [row] = await db
      .select()
      .from(comicScriptTable)
      .where(and(eq(comicScriptTable.id, id), eq(comicScriptTable.projectId, projectId)))
      .limit(1)
    if (!row) throw DataApiErrorFactory.notFound('ComicScript', id)
    return rowToScript(row)
  }

  async createScript(projectId: string, dto: CreateComicScriptDto): Promise<ComicScript> {
    const db = getDb()
    const values: NewComicScriptRow = {
      projectId,
      title: dto.title,
      synopsis: dto.synopsis,
      contentJson: dto.contentJson
    }
    const [row] = await withSqliteErrors(
      () => db.insert(comicScriptTable).values(values).returning(),
      defaultHandlersFor('ComicScript', dto.title)
    )
    logger.info('Created comic script', { id: row.id, projectId })
    return rowToScript(row)
  }

  async updateScript(projectId: string, id: string, dto: UpdateComicScriptDto): Promise<ComicScript> {
    const db = getDb()
    const existing = await this.getScriptById(projectId, id)

    const updates: Partial<NewComicScriptRow> = {}
    if (dto.title !== undefined) updates.title = dto.title
    if (dto.synopsis !== undefined) updates.synopsis = dto.synopsis
    if (dto.contentJson !== undefined) updates.contentJson = dto.contentJson

    if (Object.keys(updates).length === 0) return existing

    const [row] = await withSqliteErrors(
      () => db.update(comicScriptTable).set(updates).where(eq(comicScriptTable.id, id)).returning(),
      defaultHandlersFor('ComicScript', id)
    )
    if (!row) throw DataApiErrorFactory.notFound('ComicScript', id)
    logger.info('Updated comic script', { id, projectId })
    return rowToScript(row)
  }

  async deleteScript(projectId: string, id: string): Promise<void> {
    const db = getDb()
    await this.getScriptById(projectId, id)
    await withSqliteErrors(
      () => db.delete(comicScriptTable).where(eq(comicScriptTable.id, id)),
      defaultHandlersFor('ComicScript', id)
    )
    logger.info('Deleted comic script', { id, projectId })
  }

  // ---- Characters --------------------------------------------------------

  async listCharacters(projectId: string, query: ListComicCharactersQuery) {
    const db = getDb()
    const page = clampPage(query.page)
    const limit = clampLimit(query.limit)
    const offset = (page - 1) * limit

    const [rows, countResult] = await Promise.all([
      db
        .select()
        .from(comicCharacterTable)
        .where(eq(comicCharacterTable.projectId, projectId))
        .orderBy(asc(comicCharacterTable.name))
        .limit(limit)
        .offset(offset),
      db
        .select({ count: sql<number>`count(*)` })
        .from(comicCharacterTable)
        .where(eq(comicCharacterTable.projectId, projectId))
    ])

    return {
      items: rows.map((r) => rowToCharacter(r)),
      total: countResult[0]?.count ?? 0,
      page
    }
  }

  async getCharacterById(projectId: string, id: string): Promise<ComicCharacter> {
    const db = getDb()
    const [row] = await db
      .select()
      .from(comicCharacterTable)
      .where(and(eq(comicCharacterTable.id, id), eq(comicCharacterTable.projectId, projectId)))
      .limit(1)
    if (!row) throw DataApiErrorFactory.notFound('ComicCharacter', id)
    return rowToCharacter(row)
  }

  async createCharacter(projectId: string, dto: CreateComicCharacterDto): Promise<ComicCharacter> {
    const db = getDb()
    const values: NewComicCharacterRow = {
      projectId,
      name: dto.name,
      description: dto.description,
      personality: dto.personality,
      featuresJson: dto.featuresJson ?? [],
      voiceId: dto.voiceId
    }
    const [row] = await withSqliteErrors(
      () => db.insert(comicCharacterTable).values(values).returning(),
      defaultHandlersFor('ComicCharacter', dto.name)
    )
    logger.info('Created comic character', { id: row.id, projectId })
    return rowToCharacter(row, dto.referenceImageIds ?? [])
  }

  async updateCharacter(projectId: string, id: string, dto: UpdateComicCharacterDto): Promise<ComicCharacter> {
    const db = getDb()
    const existing = await this.getCharacterById(projectId, id)

    const updates: Partial<NewComicCharacterRow> = {}
    if (dto.name !== undefined) updates.name = dto.name
    if (dto.description !== undefined) updates.description = dto.description
    if (dto.personality !== undefined) updates.personality = dto.personality
    if (dto.featuresJson !== undefined) updates.featuresJson = dto.featuresJson
    if (dto.voiceId !== undefined) updates.voiceId = dto.voiceId

    if (Object.keys(updates).length === 0) return existing

    const [row] = await withSqliteErrors(
      () => db.update(comicCharacterTable).set(updates).where(eq(comicCharacterTable.id, id)).returning(),
      defaultHandlersFor('ComicCharacter', id)
    )
    if (!row) throw DataApiErrorFactory.notFound('ComicCharacter', id)
    logger.info('Updated comic character', { id, projectId })
    return rowToCharacter(row)
  }

  async deleteCharacter(projectId: string, id: string): Promise<void> {
    const db = getDb()
    await this.getCharacterById(projectId, id)
    await withSqliteErrors(
      () => db.delete(comicCharacterTable).where(eq(comicCharacterTable.id, id)),
      defaultHandlersFor('ComicCharacter', id)
    )
    logger.info('Deleted comic character', { id, projectId })
  }

  // ---- Panels ------------------------------------------------------------

  async listPanels(projectId: string, query: ListComicPanelsQuery) {
    const db = getDb()
    const page = clampPage(query.page)
    const limit = clampLimit(query.limit)
    const offset = (page - 1) * limit

    const conditions = [eq(comicPanelTable.projectId, projectId)]
    if (query.scriptId) {
      conditions.push(eq(comicPanelTable.scriptId, query.scriptId))
    }

    const [rows, countResult] = await Promise.all([
      db
        .select()
        .from(comicPanelTable)
        .where(and(...conditions))
        .orderBy(asc(comicPanelTable.sequence))
        .limit(limit)
        .offset(offset),
      db
        .select({ count: sql<number>`count(*)` })
        .from(comicPanelTable)
        .where(and(...conditions))
    ])

    return {
      items: rows.map(rowToPanel),
      total: countResult[0]?.count ?? 0,
      page
    }
  }

  async getPanelById(projectId: string, id: string): Promise<ComicPanel> {
    const db = getDb()
    const [row] = await db
      .select()
      .from(comicPanelTable)
      .where(and(eq(comicPanelTable.id, id), eq(comicPanelTable.projectId, projectId)))
      .limit(1)
    if (!row) throw DataApiErrorFactory.notFound('ComicPanel', id)
    return rowToPanel(row)
  }

  async createPanel(projectId: string, dto: CreateComicPanelDto): Promise<ComicPanel> {
    const db = getDb()
    const values: NewComicPanelRow = {
      projectId,
      scriptId: dto.scriptId,
      sequence: dto.sequence ?? 0,
      sceneDescription: dto.sceneDescription,
      charactersJson: dto.charactersJson ?? [],
      dialogueJson: dto.dialogueJson ?? [],
      narration: dto.narration,
      shotType: dto.shotType,
      emotion: dto.emotion,
      prompt: dto.prompt,
      imageFileId: dto.imageFileId
    }
    const [row] = await withSqliteErrors(
      () => db.insert(comicPanelTable).values(values).returning(),
      defaultHandlersFor('ComicPanel', projectId)
    )
    logger.info('Created comic panel', { id: row.id, projectId })
    return rowToPanel(row)
  }

  async updatePanel(projectId: string, id: string, dto: UpdateComicPanelDto): Promise<ComicPanel> {
    const db = getDb()
    const existing = await this.getPanelById(projectId, id)

    const updates: Partial<NewComicPanelRow> = {}
    if (dto.scriptId !== undefined) updates.scriptId = dto.scriptId
    if (dto.sequence !== undefined) updates.sequence = dto.sequence
    if (dto.sceneDescription !== undefined) updates.sceneDescription = dto.sceneDescription
    if (dto.charactersJson !== undefined) updates.charactersJson = dto.charactersJson
    if (dto.dialogueJson !== undefined) updates.dialogueJson = dto.dialogueJson
    if (dto.narration !== undefined) updates.narration = dto.narration
    if (dto.shotType !== undefined) updates.shotType = dto.shotType
    if (dto.emotion !== undefined) updates.emotion = dto.emotion
    if (dto.prompt !== undefined) updates.prompt = dto.prompt
    if (dto.imageFileId !== undefined) updates.imageFileId = dto.imageFileId

    if (Object.keys(updates).length === 0) return existing

    const [row] = await withSqliteErrors(
      () => db.update(comicPanelTable).set(updates).where(eq(comicPanelTable.id, id)).returning(),
      defaultHandlersFor('ComicPanel', id)
    )
    if (!row) throw DataApiErrorFactory.notFound('ComicPanel', id)
    logger.info('Updated comic panel', { id, projectId })
    return rowToPanel(row)
  }

  async deletePanel(projectId: string, id: string): Promise<void> {
    const db = getDb()
    await this.getPanelById(projectId, id)
    await withSqliteErrors(
      () => db.delete(comicPanelTable).where(eq(comicPanelTable.id, id)),
      defaultHandlersFor('ComicPanel', id)
    )
    logger.info('Deleted comic panel', { id, projectId })
  }

  // ---- Style Presets -----------------------------------------------------

  async listStylePresets(query: ListComicStylePresetsQuery) {
    const db = getDb()
    const page = clampPage(query.page)
    const limit = clampLimit(query.limit)
    const offset = (page - 1) * limit

    const [rows, countResult] = await Promise.all([
      db.select().from(comicStylePresetTable).orderBy(asc(comicStylePresetTable.name)).limit(limit).offset(offset),
      db.select({ count: sql<number>`count(*)` }).from(comicStylePresetTable)
    ])

    return {
      items: rows.map(rowToStylePreset),
      total: countResult[0]?.count ?? 0,
      page
    }
  }

  async getStylePresetById(id: string): Promise<ComicStylePreset> {
    const db = getDb()
    const [row] = await db.select().from(comicStylePresetTable).where(eq(comicStylePresetTable.id, id)).limit(1)
    if (!row) throw DataApiErrorFactory.notFound('ComicStylePreset', id)
    return rowToStylePreset(row)
  }

  async createStylePreset(dto: CreateComicStylePresetDto): Promise<ComicStylePreset> {
    const db = getDb()
    const values: NewComicStylePresetRow = {
      name: dto.name,
      description: dto.description,
      stylePrompt: dto.stylePrompt,
      negativePrompt: dto.negativePrompt,
      colorPaletteJson: dto.colorPaletteJson ?? [],
      forbiddenJson: dto.forbiddenJson ?? []
    }
    const [row] = await withSqliteErrors(
      () => db.insert(comicStylePresetTable).values(values).returning(),
      defaultHandlersFor('ComicStylePreset', dto.name)
    )
    logger.info('Created comic style preset', { id: row.id })
    return rowToStylePreset(row)
  }

  async updateStylePreset(id: string, dto: UpdateComicStylePresetDto): Promise<ComicStylePreset> {
    const db = getDb()
    const existing = await this.getStylePresetById(id)

    const updates: Partial<NewComicStylePresetRow> = {}
    if (dto.name !== undefined) updates.name = dto.name
    if (dto.description !== undefined) updates.description = dto.description
    if (dto.stylePrompt !== undefined) updates.stylePrompt = dto.stylePrompt
    if (dto.negativePrompt !== undefined) updates.negativePrompt = dto.negativePrompt
    if (dto.colorPaletteJson !== undefined) updates.colorPaletteJson = dto.colorPaletteJson
    if (dto.forbiddenJson !== undefined) updates.forbiddenJson = dto.forbiddenJson

    if (Object.keys(updates).length === 0) return existing

    const [row] = await withSqliteErrors(
      () => db.update(comicStylePresetTable).set(updates).where(eq(comicStylePresetTable.id, id)).returning(),
      defaultHandlersFor('ComicStylePreset', id)
    )
    if (!row) throw DataApiErrorFactory.notFound('ComicStylePreset', id)
    logger.info('Updated comic style preset', { id })
    return rowToStylePreset(row)
  }

  async deleteStylePreset(id: string): Promise<void> {
    const db = getDb()
    await this.getStylePresetById(id)
    await withSqliteErrors(
      () => db.delete(comicStylePresetTable).where(eq(comicStylePresetTable.id, id)),
      defaultHandlersFor('ComicStylePreset', id)
    )
    logger.info('Deleted comic style preset', { id })
  }
}

export const comicDramaService = new ComicDramaService()
