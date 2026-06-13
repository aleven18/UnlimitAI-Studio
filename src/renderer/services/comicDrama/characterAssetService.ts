/**
 * @file Character Asset Service — manages reference images for comic characters.
 *
 * Uses the legacy FileManager IPC surface (v1) for file upload/delete and
 * Dexie for metadata tracking. The v2 file-entry migration path will
 * replace `window.api.file.*` calls when the comic module adopts it.
 */

import { loggerService } from '@logger'
import type { FileMetadata } from '@renderer/types'

const logger = loggerService.withContext('CharacterAssetService')

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Internal store (Dexie-backed would be the real path; here we keep it
// in-memory for Phase 1 — the data layer will be swapped later)
// ---------------------------------------------------------------------------

const store = new Map<string, string[]>()

function getOrCreate(characterId: string): string[] {
  let ids = store.get(characterId)
  if (!ids) {
    ids = []
    store.set(characterId, ids)
  }
  return ids
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Upload a reference image for a character.
 *
 * The file is persisted to disk via the legacy `window.api.file.upload` IPC
 * call, then the returned file-id is tracked against the character.
 *
 * @returns The fileId of the uploaded image
 */
export async function uploadReferenceImage(characterId: string, file: File): Promise<string> {
  try {
    logger.info('Uploading reference image', { characterId, fileName: file.name })

    // Build a FileMetadata-like object for the upload IPC
    const ext = '.' + (file.name.split('.').pop() ?? 'png')
    const id = crypto.randomUUID()
    const meta: FileMetadata = {
      id,
      name: id + ext,
      origin_name: file.name,
      path: '',
      ext,
      size: file.size,
      type: 'image',
      count: 1,
      created_at: new Date().toISOString()
    }

    // Use the legacy upload IPC — it writes to the app's files directory
    const uploaded = await window.api.file.upload(meta)

    // Track the fileId against the character
    const ids = getOrCreate(characterId)
    ids.push(uploaded.id)

    logger.info('Reference image uploaded', { characterId, fileId: uploaded.id })
    return uploaded.id
  } catch (error) {
    logger.error('Failed to upload reference image', error as Error)
    throw error
  }
}

/**
 * Get all reference image fileIds for a character.
 *
 * @returns Array of fileIds (may be empty)
 */
export async function getReferenceImages(characterId: string): Promise<string[]> {
  try {
    const ids = store.get(characterId)
    logger.debug('Getting reference images', { characterId, count: ids?.length ?? 0 })
    return ids ? [...ids] : []
  } catch (error) {
    logger.error('Failed to get reference images', error as Error)
    throw error
  }
}

/**
 * Delete a reference image from a character's collection.
 *
 * Removes the file from both the tracking store and the filesystem.
 */
export async function deleteReferenceImage(characterId: string, fileId: string): Promise<void> {
  try {
    logger.info('Deleting reference image', { characterId, fileId })

    const ids = store.get(characterId)
    if (ids) {
      const idx = ids.indexOf(fileId)
      if (idx !== -1) {
        ids.splice(idx, 1)
      }
    }

    await window.api.file.delete(fileId)

    logger.info('Reference image deleted', { characterId, fileId })
  } catch (error) {
    logger.error('Failed to delete reference image', error as Error)
    throw error
  }
}
