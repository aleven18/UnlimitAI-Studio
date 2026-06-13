import { comicDramaService } from '@data/services/ComicDramaService'
import type { HandlersFor } from '@shared/data/api/apiTypes'
import type { ComicDramaSchemas } from '@shared/data/api/schemas/comicDrama'
import * as z from 'zod'
import {
  CreateComicCharacterSchema,
  CreateComicPanelSchema,
  CreateComicProjectSchema,
  CreateComicScriptSchema,
  CreateComicStylePresetSchema,
  ListComicCharactersQuerySchema,
  ListComicPanelsQuerySchema,
  ListComicProjectsQuerySchema,
  ListComicScriptsQuerySchema,
  ListComicStylePresetsQuerySchema,
  UpdateComicCharacterSchema,
  UpdateComicPanelSchema,
  UpdateComicProjectSchema,
  UpdateComicScriptSchema,
  UpdateComicStylePresetSchema
} from '@shared/data/api/schemas/comicDrama'

const IdParamsSchema = z.object({ id: z.string().uuid() })

export const comicDramaHandlers: HandlersFor<ComicDramaSchemas> = {
  // ---- Projects ----------------------------------------------------------

  '/comic-projects': {
    GET: async ({ query }) => {
      const parsed = ListComicProjectsQuerySchema.parse(query ?? {})
      return await comicDramaService.listProjects(parsed)
    },
    POST: async ({ body }) => {
      const parsed = CreateComicProjectSchema.parse(body)
      return await comicDramaService.createProject(parsed)
    }
  },

  '/comic-projects/:id': {
    GET: async ({ params }) => {
      const { id } = IdParamsSchema.parse(params)
      return await comicDramaService.getProjectById(id)
    },
    PATCH: async ({ params, body }) => {
      const { id } = IdParamsSchema.parse(params)
      const parsed = UpdateComicProjectSchema.parse(body)
      return await comicDramaService.updateProject(id, parsed)
    },
    DELETE: async ({ params }) => {
      const { id } = IdParamsSchema.parse(params)
      await comicDramaService.deleteProject(id)
      return undefined
    }
  },

  // ---- Scripts -----------------------------------------------------------

  '/comic-projects/:projectId/scripts': {
    GET: async ({ params, query }) => {
      const parsed = ListComicScriptsQuerySchema.parse(query ?? {})
      return await comicDramaService.listScripts(params.projectId, parsed)
    },
    POST: async ({ params, body }) => {
      const parsed = CreateComicScriptSchema.parse(body)
      return await comicDramaService.createScript(params.projectId, parsed)
    }
  },

  '/comic-projects/:projectId/scripts/:id': {
    GET: async ({ params }) => {
      const { id } = IdParamsSchema.parse(params)
      return await comicDramaService.getScriptById(params.projectId, id)
    },
    PATCH: async ({ params, body }) => {
      const { id } = IdParamsSchema.parse(params)
      const parsed = UpdateComicScriptSchema.parse(body)
      return await comicDramaService.updateScript(params.projectId, id, parsed)
    },
    DELETE: async ({ params }) => {
      const { id } = IdParamsSchema.parse(params)
      await comicDramaService.deleteScript(params.projectId, id)
      return undefined
    }
  },

  // ---- Characters --------------------------------------------------------

  '/comic-projects/:projectId/characters': {
    GET: async ({ params, query }) => {
      const parsed = ListComicCharactersQuerySchema.parse(query ?? {})
      return await comicDramaService.listCharacters(params.projectId, parsed)
    },
    POST: async ({ params, body }) => {
      const parsed = CreateComicCharacterSchema.parse(body)
      return await comicDramaService.createCharacter(params.projectId, parsed)
    }
  },

  '/comic-projects/:projectId/characters/:id': {
    GET: async ({ params }) => {
      const { id } = IdParamsSchema.parse(params)
      return await comicDramaService.getCharacterById(params.projectId, id)
    },
    PATCH: async ({ params, body }) => {
      const { id } = IdParamsSchema.parse(params)
      const parsed = UpdateComicCharacterSchema.parse(body)
      return await comicDramaService.updateCharacter(params.projectId, id, parsed)
    },
    DELETE: async ({ params }) => {
      const { id } = IdParamsSchema.parse(params)
      await comicDramaService.deleteCharacter(params.projectId, id)
      return undefined
    }
  },

  // ---- Panels ------------------------------------------------------------

  '/comic-projects/:projectId/panels': {
    GET: async ({ params, query }) => {
      const parsed = ListComicPanelsQuerySchema.parse(query ?? {})
      return await comicDramaService.listPanels(params.projectId, parsed)
    },
    POST: async ({ params, body }) => {
      const parsed = CreateComicPanelSchema.parse(body)
      return await comicDramaService.createPanel(params.projectId, parsed)
    }
  },

  '/comic-projects/:projectId/panels/:id': {
    GET: async ({ params }) => {
      const { id } = IdParamsSchema.parse(params)
      return await comicDramaService.getPanelById(params.projectId, id)
    },
    PATCH: async ({ params, body }) => {
      const { id } = IdParamsSchema.parse(params)
      const parsed = UpdateComicPanelSchema.parse(body)
      return await comicDramaService.updatePanel(params.projectId, id, parsed)
    },
    DELETE: async ({ params }) => {
      const { id } = IdParamsSchema.parse(params)
      await comicDramaService.deletePanel(params.projectId, id)
      return undefined
    }
  },

  // ---- Style Presets -----------------------------------------------------

  '/comic-style-presets': {
    GET: async ({ query }) => {
      const parsed = ListComicStylePresetsQuerySchema.parse(query ?? {})
      return await comicDramaService.listStylePresets(parsed)
    },
    POST: async ({ body }) => {
      const parsed = CreateComicStylePresetSchema.parse(body)
      return await comicDramaService.createStylePreset(parsed)
    }
  },

  '/comic-style-presets/:id': {
    GET: async ({ params }) => {
      const { id } = IdParamsSchema.parse(params)
      return await comicDramaService.getStylePresetById(id)
    },
    PATCH: async ({ params, body }) => {
      const { id } = IdParamsSchema.parse(params)
      const parsed = UpdateComicStylePresetSchema.parse(body)
      return await comicDramaService.updateStylePreset(id, parsed)
    },
    DELETE: async ({ params }) => {
      const { id } = IdParamsSchema.parse(params)
      await comicDramaService.deleteStylePreset(id)
      return undefined
    }
  }
}
