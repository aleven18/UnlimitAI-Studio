/**
 * @file Expression Gallery — generates multiple expression/pose reference
 * sheets for a single character using the image generator with reference images.
 */

import { loggerService } from '@logger'
import { generateImage, type ImageGenerationResult } from './imageGenerator'

const logger = loggerService.withContext('ExpressionGallery')

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

export type ExpressionType = 'happy' | 'sad' | 'angry' | 'surprised' | 'fearful' | 'disgusted' | 'proud' | 'shy'

export type PoseType = 'standing' | 'sitting' | 'walking' | 'running' | 'fighting'

export interface ExpressionAsset {
  characterId: string
  expression: ExpressionType
  candidates: ImageGenerationResult[]
}

export interface PoseAsset {
  characterId: string
  pose: PoseType
  candidates: ImageGenerationResult[]
}

export interface CharacterSheet {
  characterId: string
  expressions: Map<ExpressionType, ImageGenerationResult[]>
  poses: Map<PoseType, ImageGenerationResult[]>
}

// ---------------------------------------------------------------------------
// Prompt builders
// ---------------------------------------------------------------------------

const EXPRESSION_LABELS: Record<ExpressionType, string> = {
  happy: 'smiling brightly, joyful eyes, raised cheeks',
  sad: 'downcast eyes, slight frown, teary expression',
  angry: 'furrowed brows, clenched jaw, intense glare',
  surprised: 'wide open eyes, raised eyebrows, open mouth',
  fearful: 'wide eyes, tense face, pale complexion',
  disgusted: 'wrinkled nose, curled lip, squinted eyes',
  proud: 'slight smirk, raised chin, confident gaze',
  shy: 'averted eyes, slight blush, gentle smile'
}

const POSE_LABELS: Record<PoseType, string> = {
  standing: 'standing straight, weight evenly distributed, relaxed posture',
  sitting: 'sitting casually, one leg crossed, leaning slightly back',
  walking: 'mid-stride walking pose, one foot forward, natural arm swing',
  running: 'dynamic running pose, leaned forward, arms pumping',
  fighting: 'combat-ready stance, fists raised, feet shoulder-width apart'
}

function buildExpressionPrompt(characterDesc: string, expression: ExpressionType): string {
  const label = EXPRESSION_LABELS[expression]
  return `Character reference sheet: ${characterDesc}. Expression: ${label}. Clear face, front view, white background, consistent character design, high detail.`
}

function buildPosePrompt(characterDesc: string, pose: PoseType): string {
  const label = POSE_LABELS[pose]
  return `Character reference sheet: ${characterDesc}. Pose: ${label}. Full body view, white background, consistent character design, clean linework.`
}

// ---------------------------------------------------------------------------
// Mock fallback
// ---------------------------------------------------------------------------

function mockImageResult(seed: string): ImageGenerationResult {
  return {
    imageFileId: `mock_expr_${crypto.randomUUID()}`,
    imageUrl: `https://picsum.photos/seed/${seed}/512/512.jpg`,
    width: 512,
    height: 512,
    generationTimeMs: 30
  }
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Generate expression reference images for a character.
 * Produces 2 candidates per expression using the character's reference image.
 */
export async function generateExpressionSheet(
  characterId: string,
  characterDescription: string,
  expressions: ExpressionType[],
  referenceImageId?: string
): Promise<ExpressionAsset[]> {
  const results: ExpressionAsset[] = []

  logger.info('Generating expression sheet', {
    characterId,
    expressionCount: expressions.length
  })

  for (const expr of expressions) {
    const prompt = buildExpressionPrompt(characterDescription, expr)
    const candidates: ImageGenerationResult[] = []

    for (let i = 0; i < 2; i++) {
      try {
        const result = await generateImage({
          prompt,
          width: 512,
          height: 512,
          negativePrompt: 'blurry, deformed, extra limbs, low quality, watermark',
          ...(referenceImageId
            ? {
                imageReference: {
                  imageFileId: referenceImageId,
                  type: 'FACE',
                  weight: 0.8
                }
              }
            : {})
        })
        candidates.push(result)
      } catch (error) {
        logger.warn('Expression image generation failed, using mock', error as Error, {
          characterId,
          expression: expr,
          candidateIndex: i
        })
        candidates.push(mockImageResult(`${characterId}_${expr}_${i}_${Date.now()}`))
      }
    }

    results.push({ characterId, expression: expr, candidates })
  }

  logger.info('Expression sheet complete', {
    characterId,
    generated: results.length
  })

  return results
}

/**
 * Generate pose reference images for a character.
 * Produces 2 candidates per pose using the character's reference image.
 */
export async function generatePoseSheet(
  characterId: string,
  characterDescription: string,
  poses: PoseType[],
  referenceImageId?: string
): Promise<PoseAsset[]> {
  const results: PoseAsset[] = []

  logger.info('Generating pose sheet', { characterId, poseCount: poses.length })

  for (const pose of poses) {
    const prompt = buildPosePrompt(characterDescription, pose)
    const candidates: ImageGenerationResult[] = []

    for (let i = 0; i < 2; i++) {
      try {
        const result = await generateImage({
          prompt,
          width: 512,
          height: 768,
          negativePrompt: 'blurry, deformed, extra limbs, low quality, watermark',
          ...(referenceImageId
            ? {
                imageReference: {
                  imageFileId: referenceImageId,
                  type: 'BODY',
                  weight: 0.7
                }
              }
            : {})
        })
        candidates.push(result)
      } catch (error) {
        logger.warn('Pose image generation failed, using mock', error as Error, {
          characterId,
          pose,
          candidateIndex: i
        })
        candidates.push(mockImageResult(`${characterId}_${pose}_${i}_${Date.now()}`))
      }
    }

    results.push({ characterId, pose, candidates })
  }

  logger.info('Pose sheet complete', { characterId, generated: results.length })

  return results
}

/**
 * Generate a full character reference sheet with all 8 expressions and 5 poses.
 */
export async function getFullCharacterSheet(
  characterId: string,
  characterDescription: string,
  referenceImageId?: string
): Promise<CharacterSheet> {
  logger.info('Generating full character sheet', { characterId })

  const allExpressions: ExpressionType[] = [
    'happy',
    'sad',
    'angry',
    'surprised',
    'fearful',
    'disgusted',
    'proud',
    'shy'
  ]
  const allPoses: PoseType[] = ['standing', 'sitting', 'walking', 'running', 'fighting']

  const [expressionAssets, poseAssets] = await Promise.all([
    generateExpressionSheet(characterId, characterDescription, allExpressions, referenceImageId),
    generatePoseSheet(characterId, characterDescription, allPoses, referenceImageId)
  ])

  const expressions = new Map<ExpressionType, ImageGenerationResult[]>()
  for (const asset of expressionAssets) {
    expressions.set(asset.expression, asset.candidates)
  }

  const poses = new Map<PoseType, ImageGenerationResult[]>()
  for (const asset of poseAssets) {
    poses.set(asset.pose, asset.candidates)
  }

  logger.info('Full character sheet complete', {
    characterId,
    expressionCount: expressions.size,
    poseCount: poses.size
  })

  return { characterId, expressions, poses }
}
