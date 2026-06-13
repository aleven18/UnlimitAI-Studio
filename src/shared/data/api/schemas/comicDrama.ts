/**
 * Comic Drama DataApi schemas.
 *
 * Routes:
 * - GET/POST   /comic-projects
 * - GET/PATCH/DELETE /comic-projects/:id
 * - GET/POST   /comic-projects/:projectId/scripts
 * - GET/POST   /comic-projects/:projectId/characters
 * - GET/POST/PATCH /comic-projects/:projectId/panels
 * - GET/POST   /comic-style-presets
 */

import type { OffsetPaginationResponse } from '@shared/data/api'
import type {
  ComicCharacter,
  ComicPanel,
  ComicProject,
  ComicScript,
  ComicStylePreset
} from '@shared/data/types/comicDrama'
import * as z from 'zod'

// ---------------------------------------------------------------------------
// Shared validators
// ---------------------------------------------------------------------------

const TrimmedString = z.string().trim().min(1)

// ---------------------------------------------------------------------------
// Defaults
// ---------------------------------------------------------------------------

export const COMIC_DEFAULT_PAGE = 1
export const COMIC_DEFAULT_LIMIT = 20
export const COMIC_MAX_LIMIT = 100

// ---------------------------------------------------------------------------
// Comic Project — DTOs
// ---------------------------------------------------------------------------

export const CreateComicProjectSchema = z
  .object({
    name: TrimmedString,
    genre: z.string().optional(),
    stylePresetId: z.string().optional(),
    status: z.enum(['draft', 'generating', 'review', 'exported']).optional()
  })
  .strict()
export type CreateComicProjectDto = z.infer<typeof CreateComicProjectSchema>

export const UpdateComicProjectSchema = z
  .object({
    name: TrimmedString.optional(),
    genre: z.string().optional(),
    stylePresetId: z.string().nullable().optional(),
    status: z.enum(['draft', 'generating', 'review', 'exported']).optional(),
    scriptId: z.string().nullable().optional()
  })
  .strict()
export type UpdateComicProjectDto = z.infer<typeof UpdateComicProjectSchema>

export const ListComicProjectsQuerySchema = z.strictObject({
  page: z.int().positive().default(COMIC_DEFAULT_PAGE),
  limit: z.int().positive().max(COMIC_MAX_LIMIT).default(COMIC_DEFAULT_LIMIT),
  status: z.enum(['draft', 'generating', 'review', 'exported']).optional()
})
export type ListComicProjectsQueryParams = z.input<typeof ListComicProjectsQuerySchema>
export type ListComicProjectsQuery = z.output<typeof ListComicProjectsQuerySchema>

// ---------------------------------------------------------------------------
// Comic Script — DTOs
// ---------------------------------------------------------------------------

export const CreateComicScriptSchema = z
  .object({
    title: TrimmedString,
    synopsis: z.string().optional(),
    contentJson: z.string().optional()
  })
  .strict()
export type CreateComicScriptDto = z.infer<typeof CreateComicScriptSchema>

export const UpdateComicScriptSchema = z
  .object({
    title: TrimmedString.optional(),
    synopsis: z.string().optional(),
    contentJson: z.string().optional()
  })
  .strict()
export type UpdateComicScriptDto = z.infer<typeof UpdateComicScriptSchema>

// ---------------------------------------------------------------------------
// Comic Character — DTOs
// ---------------------------------------------------------------------------

export const CreateComicCharacterSchema = z
  .object({
    name: TrimmedString,
    description: z.string().optional(),
    personality: z.string().optional(),
    featuresJson: z.array(z.string()).optional(),
    voiceId: z.string().optional(),
    referenceImageIds: z.array(z.string()).optional()
  })
  .strict()
export type CreateComicCharacterDto = z.infer<typeof CreateComicCharacterSchema>

export const UpdateComicCharacterSchema = z
  .object({
    name: TrimmedString.optional(),
    description: z.string().optional(),
    personality: z.string().optional(),
    featuresJson: z.array(z.string()).optional(),
    voiceId: z.string().nullable().optional(),
    referenceImageIds: z.array(z.string()).optional()
  })
  .strict()
export type UpdateComicCharacterDto = z.infer<typeof UpdateComicCharacterSchema>

// ---------------------------------------------------------------------------
// Comic Panel — DTOs
// ---------------------------------------------------------------------------

export const CreateComicPanelSchema = z
  .object({
    scriptId: z.string().optional(),
    sequence: z.number().int().optional(),
    sceneDescription: z.string().optional(),
    charactersJson: z
      .array(
        z.strictObject({
          characterId: z.string(),
          action: z.string().optional(),
          expression: z.string().optional(),
          position: z.string().optional()
        })
      )
      .optional(),
    dialogueJson: z
      .array(
        z.strictObject({
          characterId: z.string(),
          text: z.string(),
          bubbleType: z.string()
        })
      )
      .optional(),
    narration: z.string().optional(),
    shotType: z.string().optional(),
    emotion: z.string().optional(),
    prompt: z.string().optional(),
    imageFileId: z.string().optional()
  })
  .strict()
export type CreateComicPanelDto = z.infer<typeof CreateComicPanelSchema>

export const UpdateComicPanelSchema = z
  .object({
    scriptId: z.string().nullable().optional(),
    sequence: z.number().int().optional(),
    sceneDescription: z.string().optional(),
    charactersJson: z
      .array(
        z.strictObject({
          characterId: z.string(),
          action: z.string().optional(),
          expression: z.string().optional(),
          position: z.string().optional()
        })
      )
      .optional(),
    dialogueJson: z
      .array(
        z.strictObject({
          characterId: z.string(),
          text: z.string(),
          bubbleType: z.string()
        })
      )
      .optional(),
    narration: z.string().nullable().optional(),
    shotType: z.string().nullable().optional(),
    emotion: z.string().nullable().optional(),
    prompt: z.string().nullable().optional(),
    imageFileId: z.string().nullable().optional()
  })
  .strict()
export type UpdateComicPanelDto = z.infer<typeof UpdateComicPanelSchema>

// ---------------------------------------------------------------------------
// Comic Style Preset — DTOs
// ---------------------------------------------------------------------------

export const CreateComicStylePresetSchema = z
  .object({
    name: TrimmedString,
    description: z.string().optional(),
    stylePrompt: TrimmedString,
    negativePrompt: z.string().optional(),
    colorPaletteJson: z.array(z.string()).optional(),
    forbiddenJson: z.array(z.string()).optional()
  })
  .strict()
export type CreateComicStylePresetDto = z.infer<typeof CreateComicStylePresetSchema>

export const UpdateComicStylePresetSchema = z
  .object({
    name: TrimmedString.optional(),
    description: z.string().optional(),
    stylePrompt: TrimmedString.optional(),
    negativePrompt: z.string().optional(),
    colorPaletteJson: z.array(z.string()).optional(),
    forbiddenJson: z.array(z.string()).optional()
  })
  .strict()
export type UpdateComicStylePresetDto = z.infer<typeof UpdateComicStylePresetSchema>

// ---------------------------------------------------------------------------
// List query schemas for sub-resources
// ---------------------------------------------------------------------------

export const ListComicScriptsQuerySchema = z.strictObject({
  page: z.int().positive().default(COMIC_DEFAULT_PAGE),
  limit: z.int().positive().max(COMIC_MAX_LIMIT).default(COMIC_DEFAULT_LIMIT)
})
export type ListComicScriptsQuery = z.output<typeof ListComicScriptsQuerySchema>

export const ListComicCharactersQuerySchema = z.strictObject({
  page: z.int().positive().default(COMIC_DEFAULT_PAGE),
  limit: z.int().positive().max(COMIC_MAX_LIMIT).default(COMIC_DEFAULT_LIMIT)
})
export type ListComicCharactersQuery = z.output<typeof ListComicCharactersQuerySchema>

export const ListComicPanelsQuerySchema = z.strictObject({
  page: z.int().positive().default(COMIC_DEFAULT_PAGE),
  limit: z.int().positive().max(COMIC_MAX_LIMIT).default(COMIC_DEFAULT_LIMIT),
  scriptId: z.string().optional()
})
export type ListComicPanelsQuery = z.output<typeof ListComicPanelsQuerySchema>

export const ListComicStylePresetsQuerySchema = z.strictObject({
  page: z.int().positive().default(COMIC_DEFAULT_PAGE),
  limit: z.int().positive().max(COMIC_MAX_LIMIT).default(COMIC_DEFAULT_LIMIT)
})
export type ListComicStylePresetsQuery = z.output<typeof ListComicStylePresetsQuerySchema>

// ---------------------------------------------------------------------------
// Schema type map
// ---------------------------------------------------------------------------

export type ComicDramaSchemas = {
  '/comic-projects': {
    GET: {
      query?: ListComicProjectsQueryParams
      response: OffsetPaginationResponse<ComicProject>
    }
    POST: {
      body: CreateComicProjectDto
      response: ComicProject
    }
  }

  '/comic-projects/:id': {
    GET: {
      params: { id: string }
      response: ComicProject
    }
    PATCH: {
      params: { id: string }
      body: UpdateComicProjectDto
      response: ComicProject
    }
    DELETE: {
      params: { id: string }
      response: void
    }
  }

  '/comic-projects/:projectId/scripts': {
    GET: {
      params: { projectId: string }
      query?: ListComicScriptsQuery
      response: OffsetPaginationResponse<ComicScript>
    }
    POST: {
      params: { projectId: string }
      body: CreateComicScriptDto
      response: ComicScript
    }
  }

  '/comic-projects/:projectId/scripts/:id': {
    GET: {
      params: { projectId: string; id: string }
      response: ComicScript
    }
    PATCH: {
      params: { projectId: string; id: string }
      body: UpdateComicScriptDto
      response: ComicScript
    }
    DELETE: {
      params: { projectId: string; id: string }
      response: void
    }
  }

  '/comic-projects/:projectId/characters': {
    GET: {
      params: { projectId: string }
      query?: ListComicCharactersQuery
      response: OffsetPaginationResponse<ComicCharacter>
    }
    POST: {
      params: { projectId: string }
      body: CreateComicCharacterDto
      response: ComicCharacter
    }
  }

  '/comic-projects/:projectId/characters/:id': {
    GET: {
      params: { projectId: string; id: string }
      response: ComicCharacter
    }
    PATCH: {
      params: { projectId: string; id: string }
      body: UpdateComicCharacterDto
      response: ComicCharacter
    }
    DELETE: {
      params: { projectId: string; id: string }
      response: void
    }
  }

  '/comic-projects/:projectId/panels': {
    GET: {
      params: { projectId: string }
      query?: ListComicPanelsQuery
      response: OffsetPaginationResponse<ComicPanel>
    }
    POST: {
      params: { projectId: string }
      body: CreateComicPanelDto
      response: ComicPanel
    }
  }

  '/comic-projects/:projectId/panels/:id': {
    GET: {
      params: { projectId: string; id: string }
      response: ComicPanel
    }
    PATCH: {
      params: { projectId: string; id: string }
      body: UpdateComicPanelDto
      response: ComicPanel
    }
    DELETE: {
      params: { projectId: string; id: string }
      response: void
    }
  }

  '/comic-style-presets': {
    GET: {
      query?: ListComicStylePresetsQuery
      response: OffsetPaginationResponse<ComicStylePreset>
    }
    POST: {
      body: CreateComicStylePresetDto
      response: ComicStylePreset
    }
  }

  '/comic-style-presets/:id': {
    GET: {
      params: { id: string }
      response: ComicStylePreset
    }
    PATCH: {
      params: { id: string }
      body: UpdateComicStylePresetDto
      response: ComicStylePreset
    }
    DELETE: {
      params: { id: string }
      response: void
    }
  }
}
