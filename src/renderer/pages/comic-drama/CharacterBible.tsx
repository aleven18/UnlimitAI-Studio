/**
 * @file CharacterBible — character asset management page.
 *
 * Displays all characters in the project with reference-image management,
 * inline editing, and AI-powered character extraction.
 */
import { Badge, Button, Input, Spinner, Textarea } from '@cherrystudio/ui'
import type { FC, ChangeEvent } from 'react'
import { useCallback, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import type { CharacterProfile } from '@shared/data/types/comicDrama'
import { loggerService } from '@logger'
import {
  deleteReferenceImage,
  getReferenceImages,
  uploadReferenceImage
} from '@renderer/services/comicDrama/characterAssetService'

const logger = loggerService.withContext('CharacterBible')

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface CharacterBibleProps {
  projectId: string
  characters: CharacterProfile[]
  onCharactersChange: (characters: CharacterProfile[]) => void
  /** Trigger AI character extraction from the current script */
  onExtractCharacters?: () => void
  isExtracting?: boolean
}

interface EditingState {
  index: number
  name: string
  description: string
  personality: string
  features: string
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

/** Single reference-image thumbnail with hover-to-delete overlay */
const ImageThumbnail: FC<{ url: string; onDelete: () => void }> = ({ url, onDelete }) => {
  const [hovered, setHovered] = useState(false)

  return (
    <div
      className="group relative aspect-square w-full overflow-hidden rounded-md border bg-gray-50"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}>
      <img src={url} alt="" className="h-full w-full object-cover" />
      {hovered && (
        <button
          className="absolute inset-0 flex items-center justify-center bg-black/40 text-white text-xs transition-colors hover:bg-black/60"
          onClick={onDelete}>
          {/** × icon */}✕
        </button>
      )}
    </div>
  )
}

/** Detail card for a single character */
const CharacterDetailCard: FC<{
  character: CharacterProfile
  characterIndex: number
  isEditing: boolean
  editDraft: EditingState | null
  referenceUrls: string[]
  onEditStart: (index: number) => void
  onEditCancel: () => void
  onEditSave: () => void
  onEditField: (field: keyof EditingState, value: string) => void
  onUpload: (index: number) => void
  onDeleteImage: (characterIndex: number, url: string) => void
}> = ({
  character,
  characterIndex,
  isEditing,
  editDraft,
  referenceUrls,
  onEditStart,
  onEditCancel,
  onEditSave,
  onEditField,
  onUpload,
  onDeleteImage
}) => {
  const { t } = useTranslation()

  if (isEditing && editDraft) {
    return (
      <div className="rounded-lg border bg-white p-4 shadow-sm">
        <div className="space-y-3">
          <Input
            value={editDraft.name}
            onChange={(e: ChangeEvent<HTMLInputElement>) => onEditField('name', e.target.value)}
            placeholder={t('comicDrama.characterBible.namePlaceholder')}
          />
          <Textarea
            value={editDraft.description}
            onChange={(e: ChangeEvent<HTMLTextAreaElement>) => onEditField('description', e.target.value)}
            placeholder={t('comicDrama.characterBible.descriptionPlaceholder')}
            className="min-h-[60px] resize-y"
          />
          <Input
            value={editDraft.personality}
            onChange={(e: ChangeEvent<HTMLInputElement>) => onEditField('personality', e.target.value)}
            placeholder={t('comicDrama.characterBible.personalityPlaceholder')}
          />
          <Input
            value={editDraft.features}
            onChange={(e: ChangeEvent<HTMLInputElement>) => onEditField('features', e.target.value)}
            placeholder={t('comicDrama.characterBible.featuresPlaceholder')}
          />
          <div className="flex gap-2">
            <Button size="sm" onClick={onEditSave}>
              {t('comicDrama.characterBible.save')}
            </Button>
            <Button size="sm" variant="outline" onClick={onEditCancel}>
              {t('comicDrama.characterBible.cancel')}
            </Button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="rounded-lg border bg-white p-4 shadow-sm transition-shadow hover:shadow-md">
      {/* Header: name + edit button */}
      <div className="mb-2 flex items-start justify-between">
        <h3 className="font-semibold text-gray-900 text-sm">{character.name}</h3>
        <Button size="sm" variant="ghost" onClick={() => onEditStart(characterIndex)}>
          {t('comicDrama.characterBible.edit')}
        </Button>
      </div>

      {/* Description */}
      {character.description && <p className="mb-2 line-clamp-3 text-gray-500 text-xs">{character.description}</p>}

      {/* Personality */}
      {character.personality && <p className="mb-2 text-gray-400 text-xs">{character.personality}</p>}

      {/* Feature badges */}
      {character.features.length > 0 && (
        <div className="mb-3 flex flex-wrap gap-1">
          {character.features.map((feat) => (
            <Badge key={feat} variant="secondary" className="text-xs">
              {feat}
            </Badge>
          ))}
        </div>
      )}

      {/* Reference images */}
      <div className="mb-3">
        <p className="mb-1.5 font-medium text-gray-600 text-xs">{t('comicDrama.characterBible.referenceImages')}</p>
        <div className="grid grid-cols-4 gap-2">
          {referenceUrls.slice(0, 4).map((url) => (
            <ImageThumbnail key={url} url={url} onDelete={() => onDeleteImage(characterIndex, url)} />
          ))}
          {referenceUrls.length < 4 && (
            <button
              className="flex aspect-square w-full items-center justify-center rounded-md border-2 border-gray-200 border-dashed text-gray-300 text-lg transition-colors hover:border-blue-400 hover:text-blue-400"
              onClick={() => onUpload(characterIndex)}>
              +
            </button>
          )}
        </div>
      </div>

      {/* Upload button (when 4 images already exist) */}
      {referenceUrls.length >= 4 && (
        <Button size="sm" variant="outline" onClick={() => onUpload(characterIndex)}>
          {t('comicDrama.characterBible.uploadImage')}
        </Button>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

const CharacterBible: FC<CharacterBibleProps> = ({
  projectId,
  characters,
  onCharactersChange,
  onExtractCharacters,
  isExtracting
}) => {
  const { t } = useTranslation()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [uploadingIndex, setUploadingIndex] = useState<number | null>(null)

  // Inline editing state
  const [editingIndex, setEditingIndex] = useState<number | null>(null)
  const [editDraft, setEditDraft] = useState<EditingState | null>(null)

  // Add-character dialog state
  const [showAddDialog, setShowAddDialog] = useState(false)
  const [newChar, setNewChar] = useState({ name: '', description: '', personality: '', features: '' })

  // Reference images per character (index → urls)
  const [refImages, setRefImages] = useState<Map<number, string[]>>(new Map())

  // ---- Inline editing handlers ----

  const handleEditStart = useCallback(
    (index: number) => {
      const char = characters[index]
      setEditDraft({
        index,
        name: char.name,
        description: char.description,
        personality: char.personality ?? '',
        features: char.features.join(', ')
      })
      setEditingIndex(index)
    },
    [characters]
  )

  const handleEditCancel = useCallback(() => {
    setEditingIndex(null)
    setEditDraft(null)
  }, [])

  const handleEditSave = useCallback(() => {
    if (!editDraft) return
    const updated = [...characters]
    updated[editDraft.index] = {
      name: editDraft.name,
      description: editDraft.description,
      personality: editDraft.personality || null,
      features: editDraft.features
        .split(/[,，]/)
        .map((s) => s.trim())
        .filter(Boolean)
    }
    onCharactersChange(updated)
    setEditingIndex(null)
    setEditDraft(null)
  }, [characters, editDraft, onCharactersChange])

  const handleEditField = useCallback((field: keyof EditingState, value: string) => {
    setEditDraft((prev) => (prev ? { ...prev, [field]: value } : prev))
  }, [])

  // ---- Reference image handlers ----

  const handleUpload = useCallback(
    async (characterIndex: number, file: File) => {
      setUploadingIndex(characterIndex)
      try {
        const charId = `${projectId}_${characters[characterIndex].name}`
        await uploadReferenceImage(charId, file)
        // Refresh reference images for this character
        const ids = await getReferenceImages(charId)
        // Build placeholder URLs from file ids
        const urls = ids.map((id) => `file://${id}`)
        setRefImages((prev) => {
          const next = new Map(prev)
          next.set(characterIndex, urls)
          return next
        })
      } catch (err) {
        logger.error('Upload failed', err as Error)
      } finally {
        setUploadingIndex(null)
      }
    },
    [projectId, characters]
  )

  const handleDeleteImage = useCallback(
    async (characterIndex: number, url: string) => {
      try {
        const charId = `${projectId}_${characters[characterIndex].name}`
        // Extract fileId from the placeholder URL
        const fileId = url.replace('file://', '')
        await deleteReferenceImage(charId, fileId)
        setRefImages((prev) => {
          const next = new Map(prev)
          const current = next.get(characterIndex) ?? []
          next.set(
            characterIndex,
            current.filter((u) => u !== url)
          )
          return next
        })
      } catch (err) {
        logger.error('Delete failed', err as Error)
      }
    },
    [projectId, characters]
  )

  // Hidden file input trigger
  const pendingUploadIndex = useRef<number | null>(null)

  const handleUploadClick = useCallback((index: number) => {
    pendingUploadIndex.current = index
    fileInputRef.current?.click()
  }, [])

  const handleFileChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0]
      if (file && pendingUploadIndex.current !== null) {
        handleUpload(pendingUploadIndex.current, file)
      }
      // Reset input value so re-selecting the same file works
      e.target.value = ''
      pendingUploadIndex.current = null
    },
    [handleUpload]
  )

  // ---- Add character handlers ----

  const handleAddCharacter = useCallback(() => {
    if (!newChar.name.trim()) return
    const char: CharacterProfile = {
      name: newChar.name.trim(),
      description: newChar.description.trim(),
      personality: newChar.personality.trim() || null,
      features: newChar.features
        .split(/[,，]/)
        .map((s) => s.trim())
        .filter(Boolean)
    }
    onCharactersChange([...characters, char])
    setNewChar({ name: '', description: '', personality: '', features: '' })
    setShowAddDialog(false)
  }, [characters, newChar, onCharactersChange])

  // ---- Render ----

  return (
    <div className="h-full overflow-auto p-6">
      {/* Hidden file input */}
      <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleFileChange} />

      {/* Toolbar */}
      <div className="mb-6 flex items-center gap-3">
        <Button onClick={() => setShowAddDialog(true)}>{t('comicDrama.characterBible.addCharacter')}</Button>
        {onExtractCharacters && (
          <Button variant="outline" onClick={onExtractCharacters} disabled={isExtracting}>
            {isExtracting && <Spinner className="mr-2 h-3 w-3" />}
            {t('comicDrama.characterBible.extractCharacters')}
          </Button>
        )}
      </div>

      {/* Add-character dialog */}
      {showAddDialog && (
        <div className="mb-6 rounded-lg border bg-gray-50 p-4">
          <h3 className="mb-3 font-semibold text-sm">{t('comicDrama.characterBible.addCharacter')}</h3>
          <div className="space-y-3">
            <Input
              value={newChar.name}
              onChange={(e: ChangeEvent<HTMLInputElement>) => setNewChar((p) => ({ ...p, name: e.target.value }))}
              placeholder={t('comicDrama.characterBible.namePlaceholder')}
            />
            <Textarea
              value={newChar.description}
              onChange={(e: ChangeEvent<HTMLTextAreaElement>) =>
                setNewChar((p) => ({ ...p, description: e.target.value }))
              }
              placeholder={t('comicDrama.characterBible.descriptionPlaceholder')}
              className="min-h-[60px] resize-y"
            />
            <Input
              value={newChar.personality}
              onChange={(e: ChangeEvent<HTMLInputElement>) =>
                setNewChar((p) => ({ ...p, personality: e.target.value }))
              }
              placeholder={t('comicDrama.characterBible.personalityPlaceholder')}
            />
            <Input
              value={newChar.features}
              onChange={(e: ChangeEvent<HTMLInputElement>) => setNewChar((p) => ({ ...p, features: e.target.value }))}
              placeholder={t('comicDrama.characterBible.featuresPlaceholder')}
            />
            <div className="flex gap-2">
              <Button size="sm" onClick={handleAddCharacter}>
                {t('comicDrama.characterBible.save')}
              </Button>
              <Button size="sm" variant="outline" onClick={() => setShowAddDialog(false)}>
                {t('comicDrama.characterBible.cancel')}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Character grid */}
      {characters.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-gray-400">
          <p>{t('comicDrama.characterBible.empty')}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {characters.map((char, idx) => (
            <CharacterDetailCard
              key={`${char.name}-${idx}`}
              character={char}
              characterIndex={idx}
              isEditing={editingIndex === idx}
              editDraft={editDraft}
              referenceUrls={refImages.get(idx) ?? []}
              onEditStart={handleEditStart}
              onEditCancel={handleEditCancel}
              onEditSave={handleEditSave}
              onEditField={handleEditField}
              onUpload={handleUploadClick}
              onDeleteImage={handleDeleteImage}
            />
          ))}
        </div>
      )}

      {/* Upload overlay spinner */}
      {uploadingIndex !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/20">
          <div className="flex items-center gap-2 rounded-lg bg-white px-6 py-4 shadow-lg">
            <Spinner className="h-5 w-5" />
            <span className="text-sm">{t('comicDrama.characterBible.uploading')}</span>
          </div>
        </div>
      )}
    </div>
  )
}

export default CharacterBible
