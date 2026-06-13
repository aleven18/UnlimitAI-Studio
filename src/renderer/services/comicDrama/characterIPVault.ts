/**
 * @file Character IP Vault — cross-project character reuse system.
 *
 * Manages character templates, variants, relationships, and tags
 * for reusing characters across different comic-drama projects.
 */

import { loggerService } from '@logger'
import type { ComicCharacter } from '@shared/data/types/comicDrama'

const logger = loggerService.withContext('CharacterIPVault')

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

export interface CharacterTemplate {
  id: string
  name: string
  description: string
  personality: string
  features: string[]
  catchphrase: string | null
  backstory: string | null
  referenceImageIds: string[]
  tags: string[]
  sourceProjectId: string | null
  createdAt: string
}

export type RelationshipType = 'friend' | 'enemy' | 'lover' | 'mentor' | 'rival' | 'family' | 'colleague' | 'stranger'

export interface Relationship {
  fromId: string
  toId: string
  type: RelationshipType
  description: string
  intensity: number // 1-10
}

export interface RelationshipGraph {
  characterIds: string[]
  relationships: Relationship[]
}

export type VariantType = 'youth' | 'adult' | 'dark' | 'parallel' | 'elder' | 'power_up' | 'casual'

export interface CharacterVariant {
  type: VariantType
  name: string
  description: string
  modifiedFeatures: string[]
  modifiedPersonality: string
}

// ---------------------------------------------------------------------------
// Internal vault store
// ---------------------------------------------------------------------------

const vaultStore = new Map<string, CharacterTemplate>()

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Export an existing character as a reusable template.
 */
export async function exportAsTemplate(character: ComicCharacter): Promise<CharacterTemplate> {
  try {
    logger.info('Exporting character as template', {
      characterId: character.id,
      name: character.name
    })

    const template: CharacterTemplate = {
      id: crypto.randomUUID(),
      name: character.name,
      description: character.description ?? '',
      personality: character.personality ?? '',
      features: character.featuresJson,
      catchphrase: null,
      backstory: null,
      referenceImageIds: character.referenceImageIds,
      tags: inferTags(character),
      sourceProjectId: character.projectId,
      createdAt: new Date().toISOString()
    }

    vaultStore.set(template.id, template)

    logger.info('Template exported', {
      templateId: template.id,
      name: template.name,
      tags: template.tags
    })

    return template
  } catch (error) {
    logger.error('exportAsTemplate failed', error)
    throw error
  }
}

/**
 * Import a character template into a new project.
 */
export async function importFromTemplate(template: CharacterTemplate, projectId: string): Promise<ComicCharacter> {
  try {
    logger.info('Importing character from template', {
      templateId: template.id,
      templateName: template.name,
      targetProjectId: projectId
    })

    const character: ComicCharacter = {
      id: crypto.randomUUID(),
      projectId,
      name: template.name,
      description: template.description,
      personality: template.personality,
      featuresJson: template.features,
      voiceId: null,
      referenceImageIds: template.referenceImageIds,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    }

    logger.info('Character imported from template', {
      characterId: character.id,
      name: character.name
    })

    return character
  } catch (error) {
    logger.error('importFromTemplate failed', error)
    throw error
  }
}

/**
 * Build a relationship graph from a list of characters.
 * Uses personality and feature heuristics to suggest initial relationships.
 */
export function buildRelationshipGraph(
  characters: ComicCharacter[],
  existingRelationships?: Relationship[]
): RelationshipGraph {
  logger.info('Building relationship graph', { characterCount: characters.length })

  const relationships: Relationship[] = existingRelationships ? [...existingRelationships] : []

  // Heuristic: suggest relationships based on personality keywords
  const personalityKeywords: Record<RelationshipType, string[]> = {
    friend: ['friendly', 'kind', 'loyal', 'cheerful', 'supportive'],
    enemy: ['ruthless', 'cunning', 'arrogant', 'cold', 'competitive'],
    lover: ['passionate', 'gentle', 'romantic', 'caring', 'devoted'],
    mentor: ['wise', 'experienced', 'patient', 'knowledgeable', 'guiding'],
    rival: ['ambitious', 'competitive', 'determined', 'proud', 'strong'],
    family: ['protective', 'caring', 'responsible'],
    colleague: ['professional', 'reliable', 'efficient'],
    stranger: []
  }

  // For each pair of characters, check if their personalities suggest a relationship
  for (let i = 0; i < characters.length; i++) {
    for (let j = i + 1; j < characters.length; j++) {
      const charA = characters[i]
      const charB = characters[j]

      // Skip if a relationship already exists between these two
      const existingRel = relationships.find(
        (r) => (r.fromId === charA.id && r.toId === charB.id) || (r.fromId === charB.id && r.toId === charA.id)
      )
      if (existingRel) continue

      const personalityA = (charA.personality ?? '').toLowerCase()
      const personalityB = (charB.personality ?? '').toLowerCase()

      // Check for opposing traits (enemies/rivals)
      const isCompetitiveA = personalityKeywords.rival.some((k) => personalityA.includes(k))
      const isCompetitiveB = personalityKeywords.rival.some((k) => personalityB.includes(k))
      if (isCompetitiveA && isCompetitiveB) {
        relationships.push({
          fromId: charA.id,
          toId: charB.id,
          type: 'rival',
          description: `${charA.name} and ${charB.name} share a competitive dynamic`,
          intensity: 7
        })
        continue
      }

      // Check for friendly traits
      const isFriendlyA = personalityKeywords.friend.some((k) => personalityA.includes(k))
      const isFriendlyB = personalityKeywords.friend.some((k) => personalityB.includes(k))
      if (isFriendlyA || isFriendlyB) {
        relationships.push({
          fromId: charA.id,
          toId: charB.id,
          type: 'friend',
          description: `${charA.name} and ${charB.name} share a friendly bond`,
          intensity: 5
        })
      }
    }
  }

  logger.info('Relationship graph built', {
    characters: characters.length,
    relationships: relationships.length
  })

  return {
    characterIds: characters.map((c) => c.id),
    relationships
  }
}

/**
 * Create a variant of an existing character (e.g., younger version, dark version).
 */
export function createVariant(baseCharacter: ComicCharacter, variant: CharacterVariant): ComicCharacter {
  logger.info('Creating character variant', {
    baseId: baseCharacter.id,
    variantType: variant.type
  })

  const variantDescriptions: Record<VariantType, string> = {
    youth: 'Younger version with brighter eyes and smaller frame',
    adult: 'Mature version with more defined features',
    dark: 'Darkened version with shadowy aura and altered colors',
    parallel: 'Mirror universe version with inverted personality traits',
    elder: 'Older version with wrinkles and grey streaks',
    power_up: 'Powered-up version with glowing aura and intense expression',
    casual: 'Casual everyday outfit version'
  }

  const mergedFeatures = [
    ...baseCharacter.featuresJson.filter(
      (f) => !variant.modifiedFeatures.some((mf) => f.toLowerCase().includes(mf.toLowerCase()))
    ),
    ...variant.modifiedFeatures
  ]

  const newCharacter: ComicCharacter = {
    id: crypto.randomUUID(),
    projectId: baseCharacter.projectId,
    name: `${baseCharacter.name} (${variant.name})`,
    description: `${variantDescriptions[variant.type]}. ${variant.description}`,
    personality: variant.modifiedPersonality ?? baseCharacter.personality ?? '',
    featuresJson: mergedFeatures,
    voiceId: baseCharacter.voiceId,
    referenceImageIds: [...baseCharacter.referenceImageIds],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  }

  logger.info('Variant created', {
    variantId: newCharacter.id,
    name: newCharacter.name
  })

  return newCharacter
}

/**
 * Search templates by tags (partial match).
 */
export function searchByTags(tags: string[], vault?: CharacterTemplate[]): CharacterTemplate[] {
  const source = vault ?? Array.from(vaultStore.values())
  const normalizedTags = tags.map((t) => t.toLowerCase())

  const results = source.filter((template) =>
    normalizedTags.some(
      (searchTag) =>
        template.tags.some((templateTag) => templateTag.toLowerCase().includes(searchTag)) ||
        template.name.toLowerCase().includes(searchTag)
    )
  )

  logger.info('Tag search complete', {
    searchTags: tags,
    results: results.length
  })

  return results
}

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

/**
 * Infer personality archetype tags from character features and personality text.
 */
function inferTags(character: ComicCharacter): string[] {
  const tags: string[] = []
  const text = `${character.personality ?? ''} ${character.featuresJson.join(' ')}`.toLowerCase()

  const tagKeywords: Record<string, string[]> = {
    tsundere: ['cold outside', 'warm inside', 'tsundere', 'harsh exterior'],
    hot_blooded: ['passionate', 'energetic', 'determined', 'fierce', 'hothead'],
    scheming: ['cunning', 'manipulative', 'calculating', 'strategic', 'scheming'],
    healing: ['gentle', 'kind', 'warm', 'nurturing', 'comforting', 'caring'],
    cool: ['calm', 'composed', 'stoic', 'cool', 'collected', 'aloof'],
    genius: ['intelligent', 'smart', 'brilliant', 'genius', 'clever', 'analytical'],
    warrior: ['strong', 'fighter', 'combat', 'martial', 'sword', 'warrior'],
    mysterious: ['mysterious', 'enigmatic', 'hidden', 'secret', 'unknown'],
    comic_relief: ['funny', 'clumsy', 'goofy', 'comic', 'silly', 'joker'],
    leader: ['leader', 'commander', 'captain', 'boss', 'chief']
  }

  for (const [tag, keywords] of Object.entries(tagKeywords)) {
    if (keywords.some((kw) => text.includes(kw))) {
      tags.push(tag)
    }
  }

  if (tags.length === 0) {
    tags.push('original')
  }

  return tags
}
