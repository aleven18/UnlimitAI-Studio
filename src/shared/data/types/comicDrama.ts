import * as z from 'zod'

// ---------------------------------------------------------------------------
// Comic Drama — shared domain types
// ---------------------------------------------------------------------------

// --- Enums / literals ---

export const ComicProjectStatusSchema = z.enum(['draft', 'generating', 'review', 'exported'])
export type ComicProjectStatus = z.infer<typeof ComicProjectStatusSchema>

export const ShotTypeSchema = z.enum([
  'extreme_close_up',
  'close_up',
  'medium_close_up',
  'medium',
  'medium_long',
  'long',
  'extreme_long',
  'birds_eye',
  'worms_eye',
  'over_the_shoulder',
  'dutch_angle',
  'pov'
])
export type ShotType = z.infer<typeof ShotTypeSchema>

export const BubbleTypeSchema = z.enum(['speech', 'thought', 'narration', 'whisper', 'shout', 'sfx'])
export type BubbleType = z.infer<typeof BubbleTypeSchema>

// --- Nested content types (stored as JSON inside rows) ---

export const PanelCharacterSchema = z.strictObject({
  characterId: z.string(),
  action: z.string().optional(),
  expression: z.string().optional(),
  position: z.string().optional()
})
export type PanelCharacter = z.infer<typeof PanelCharacterSchema>

export const DialogueSchema = z.strictObject({
  characterId: z.string(),
  text: z.string(),
  bubbleType: BubbleTypeSchema
})
export type Dialogue = z.infer<typeof DialogueSchema>

// --- Top-level entity schemas ---

export const ComicProjectSchema = z.strictObject({
  id: z.string(),
  name: z.string(),
  genre: z.string().optional().nullable(),
  stylePresetId: z.string().optional().nullable(),
  status: ComicProjectStatusSchema,
  scriptId: z.string().optional().nullable(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime()
})
export type ComicProject = z.infer<typeof ComicProjectSchema>

export const ComicScriptSchema = z.strictObject({
  id: z.string(),
  projectId: z.string(),
  title: z.string(),
  synopsis: z.string().optional().nullable(),
  contentJson: z.string(), // JSON string of ScriptContent
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime()
})
export type ComicScript = z.infer<typeof ComicScriptSchema>

export const ComicCharacterSchema = z.strictObject({
  id: z.string(),
  projectId: z.string(),
  name: z.string(),
  description: z.string().optional().nullable(),
  personality: z.string().optional().nullable(),
  featuresJson: z.array(z.string()), // stored as JSON text in DB
  voiceId: z.string().optional().nullable(),
  referenceImageIds: z.array(z.string()),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime()
})
export type ComicCharacter = z.infer<typeof ComicCharacterSchema>

export const ComicPanelSchema = z.strictObject({
  id: z.string(),
  projectId: z.string(),
  scriptId: z.string().optional().nullable(),
  sequence: z.number().int(),
  sceneDescription: z.string().optional().nullable(),
  charactersJson: z.array(PanelCharacterSchema), // stored as JSON text in DB
  dialogueJson: z.array(DialogueSchema), // stored as JSON text in DB
  narration: z.string().optional().nullable(),
  shotType: ShotTypeSchema.optional().nullable(),
  emotion: z.string().optional().nullable(),
  prompt: z.string().optional().nullable(),
  imageFileId: z.string().optional().nullable(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime()
})
export type ComicPanel = z.infer<typeof ComicPanelSchema>

export const ComicStylePresetSchema = z.strictObject({
  id: z.string(),
  name: z.string(),
  description: z.string().optional().nullable(),
  stylePrompt: z.string(),
  negativePrompt: z.string().optional().nullable(),
  colorPaletteJson: z.array(z.string()).optional().nullable(), // stored as JSON text
  forbiddenJson: z.array(z.string()).optional().nullable(), // stored as JSON text
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime()
})
export type ComicStylePreset = z.infer<typeof ComicStylePresetSchema>

// ---------------------------------------------------------------------------
// Business-layer types (used by services, not persisted directly)
// ---------------------------------------------------------------------------

/** Character profile extracted from a script */
export const CharacterProfileSchema = z.strictObject({
  name: z.string(),
  description: z.string(),
  personality: z.string().optional().nullable(),
  features: z.array(z.string())
})
export type CharacterProfile = z.infer<typeof CharacterProfileSchema>

/** A single panel within the storyboard (flat, sequential) */
export const StoryboardPanelSchema = z.strictObject({
  sequence: z.number().int(),
  sceneDescription: z.string(),
  characters: z.array(PanelCharacterSchema),
  dialogue: z.array(DialogueSchema),
  shotType: ShotTypeSchema.optional().nullable(),
  emotion: z.string().optional().nullable()
})
export type StoryboardPanel = z.infer<typeof StoryboardPanelSchema>

/** A panel inside a scene (part of ScriptContent structure) */
export const ScriptPanelSchema = z.strictObject({
  description: z.string(),
  characters: z.array(PanelCharacterSchema),
  dialogue: z.array(DialogueSchema),
  shotType: ShotTypeSchema.optional().nullable(),
  emotion: z.string().optional().nullable()
})
export type ScriptPanel = z.infer<typeof ScriptPanelSchema>

/** A scene inside an act */
export const ScriptSceneSchema = z.strictObject({
  title: z.string().optional().nullable(),
  setting: z.string().optional().nullable(),
  panels: z.array(ScriptPanelSchema)
})
export type ScriptScene = z.infer<typeof ScriptSceneSchema>

/** An act in the script */
export const ScriptActSchema = z.strictObject({
  title: z.string().optional().nullable(),
  scenes: z.array(ScriptSceneSchema)
})
export type ScriptAct = z.infer<typeof ScriptActSchema>

/** Full script content — the JSON structure stored in ComicScript.contentJson */
export const ScriptContentSchema = z.strictObject({
  title: z.string(),
  genre: z.string().optional().nullable(),
  synopsis: z.string().optional().nullable(),
  characters: z.array(CharacterProfileSchema),
  acts: z.array(ScriptActSchema)
})
export type ScriptContent = z.infer<typeof ScriptContentSchema>
