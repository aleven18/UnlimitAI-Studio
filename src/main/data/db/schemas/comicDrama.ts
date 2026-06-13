import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core'

import { createUpdateTimestamps, uuidPrimaryKey } from './_columnHelpers'

// ---------------------------------------------------------------------------
// JSON column helper types
// ---------------------------------------------------------------------------

type PanelCharacter = { characterId: string; action?: string; expression?: string; position?: string }
type Dialogue = { characterId: string; text: string; bubbleType: string }

// ---------------------------------------------------------------------------
// comic_project — top-level project container
// ---------------------------------------------------------------------------

export const comicProjectTable = sqliteTable('comic_project', {
  id: uuidPrimaryKey(),
  name: text().notNull(),
  genre: text(),
  stylePresetId: text('style_preset_id'),
  status: text().$type<'draft' | 'generating' | 'review' | 'exported'>().notNull().default('draft'),
  scriptId: text('script_id'),
  ...createUpdateTimestamps
})

export type ComicProjectRow = typeof comicProjectTable.$inferSelect
export type NewComicProjectRow = typeof comicProjectTable.$inferInsert

// ---------------------------------------------------------------------------
// comic_script — script content for a project
// ---------------------------------------------------------------------------

export const comicScriptTable = sqliteTable('comic_script', {
  id: uuidPrimaryKey(),
  projectId: text('project_id')
    .notNull()
    .references(() => comicProjectTable.id, { onDelete: 'cascade' }),
  title: text().notNull(),
  synopsis: text(),
  contentJson: text('content_json'), // JSON string of ScriptContent
  ...createUpdateTimestamps
})

export type ComicScriptRow = typeof comicScriptTable.$inferSelect
export type NewComicScriptRow = typeof comicScriptTable.$inferInsert

// ---------------------------------------------------------------------------
// comic_character — reusable characters for a project
// ---------------------------------------------------------------------------

export const comicCharacterTable = sqliteTable('comic_character', {
  id: uuidPrimaryKey(),
  projectId: text('project_id')
    .notNull()
    .references(() => comicProjectTable.id, { onDelete: 'cascade' }),
  name: text().notNull(),
  description: text(),
  personality: text(),
  featuresJson: text('features_json', { mode: 'json' }).$type<string[]>().notNull().default([]),
  voiceId: text('voice_id'),
  ...createUpdateTimestamps
})

export type ComicCharacterRow = typeof comicCharacterTable.$inferSelect
export type NewComicCharacterRow = typeof comicCharacterTable.$inferInsert

// ---------------------------------------------------------------------------
// comic_panel — individual panels within a project
// ---------------------------------------------------------------------------

export const comicPanelTable = sqliteTable('comic_panel', {
  id: uuidPrimaryKey(),
  projectId: text('project_id')
    .notNull()
    .references(() => comicProjectTable.id, { onDelete: 'cascade' }),
  scriptId: text('script_id').references(() => comicScriptTable.id, { onDelete: 'set null' }),
  sequence: integer().notNull().default(0),
  sceneDescription: text('scene_description'),
  charactersJson: text('characters_json', { mode: 'json' }).$type<PanelCharacter[]>().notNull().default([]),
  dialogueJson: text('dialogue_json', { mode: 'json' }).$type<Dialogue[]>().notNull().default([]),
  narration: text(),
  shotType: text('shot_type'),
  emotion: text(),
  prompt: text(),
  imageFileId: text('image_file_id'),
  ...createUpdateTimestamps
})

export type ComicPanelRow = typeof comicPanelTable.$inferSelect
export type NewComicPanelRow = typeof comicPanelTable.$inferInsert

// ---------------------------------------------------------------------------
// comic_style_preset — reusable style presets
// ---------------------------------------------------------------------------

export const comicStylePresetTable = sqliteTable('comic_style_preset', {
  id: uuidPrimaryKey(),
  name: text().notNull(),
  description: text(),
  stylePrompt: text('style_prompt').notNull(),
  negativePrompt: text('negative_prompt'),
  colorPaletteJson: text('color_palette_json', { mode: 'json' }).$type<string[]>().default([]),
  forbiddenJson: text('forbidden_json', { mode: 'json' }).$type<string[]>().default([]),
  ...createUpdateTimestamps
})

export type ComicStylePresetRow = typeof comicStylePresetTable.$inferSelect
export type NewComicStylePresetRow = typeof comicStylePresetTable.$inferInsert
