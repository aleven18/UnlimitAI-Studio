import { Check, LoaderCircle, RotateCcw, Zap } from 'lucide-react'
import {
  Button,
  Combobox,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Textarea
} from '@cherrystudio/ui'
import { loggerService } from '@logger'
import EmojiPicker from '@renderer/components/EmojiPicker'
import { TopView } from '@renderer/components/TopView'
import { useAssistantPresets } from '@renderer/hooks/useAssistantPresets'
import { useSidebarIconShow } from '@renderer/hooks/useSidebarIcon'
import { fetchGenerate } from '@renderer/services/ApiService'
import { getDefaultModel } from '@renderer/services/AssistantService'
import { estimateTextTokens } from '@renderer/services/TokenService'
import { useAppSelector } from '@renderer/store'
import type { AssistantPreset, KnowledgeBase } from '@renderer/types'
import { getLeadingEmoji, uuid } from '@renderer/utils'
import { AGENT_PROMPT } from '@shared/config/prompts'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import stringWidth from 'string-width'
import styled from 'styled-components'

interface Props {
  resolve: (data: AssistantPreset | null) => void
}

const logger = loggerService.withContext('AddAssistantPresetPopup')

const PopupContainer: React.FC<Props> = ({ resolve }) => {
  const [open, setOpen] = useState(true)
  const { t } = useTranslation()
  const { addAssistantPreset } = useAssistantPresets()
  const [emoji, setEmoji] = useState('')
  const [name, setName] = useState('')
  const [prompt, setPrompt] = useState('')
  const [knowledgeBaseIds, setKnowledgeBaseIds] = useState<string[]>([])
  const [loading, setLoading] = useState(false)
  const [showUndoButton, setShowUndoButton] = useState(false)
  const [originalPrompt, setOriginalPrompt] = useState('')
  const [tokenCount, setTokenCount] = useState(0)
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false)
  const knowledgeState = useAppSelector((state) => state.knowledge)
  const showKnowledgeIcon = useSidebarIconShow('knowledge')
  const knowledgeOptions: { label: string; value: string }[] = []

  knowledgeState.bases.forEach((base) => {
    knowledgeOptions.push({
      label: base.name,
      value: base.id
    })
  })

  useEffect(() => {
    setTokenCount(prompt ? estimateTextTokens(prompt) : 0)
  }, [prompt])

  const handleSubmit = () => {
    const _emoji = emoji || getLeadingEmoji(name)

    if (name.trim() === '' || prompt.trim() === '') {
      return
    }

    const _agent: AssistantPreset = {
      id: uuid(),
      name: name,
      knowledge_bases: knowledgeBaseIds
        ?.map((id) => knowledgeState.bases.find((t) => t.id === id))
        ?.filter((base): base is KnowledgeBase => base !== undefined),
      emoji: _emoji,
      prompt: prompt,
      defaultModel: getDefaultModel(),
      type: 'agent',
      topics: [],
      messages: []
    }

    addAssistantPreset(_agent)
    resolve(_agent)
    setOpen(false)
  }

  const handleCancel = () => {
    if (hasUnsavedChanges) {
      window.modal.confirm({
        title: t('common.confirm'),
        content: t('assistants.presets.add.unsaved_changes_warning'),
        okText: t('common.confirm'),
        cancelText: t('common.cancel'),
        centered: true,
        onOk: () => {
          setOpen(false)
        }
      })
    } else {
      setOpen(false)
    }
  }

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      resolve(null)
    }
  }

  const handleGenerateButtonClick = async () => {
    const promptText = prompt || name

    if (!promptText) {
      return
    }

    if (prompt) {
      void navigator.clipboard.writeText(prompt)
    }

    setLoading(true)
    setShowUndoButton(false)

    try {
      const generatedText = await fetchGenerate({
        prompt: AGENT_PROMPT,
        content: promptText
      })
      setPrompt(generatedText)
      setShowUndoButton(true)
      setOriginalPrompt(prompt)
      setHasUnsavedChanges(true)
    } catch (error) {
      logger.error('Error fetching data:', error as Error)
    }

    setLoading(false)
  }

  const handleUndoButtonClick = async () => {
    setPrompt(originalPrompt)
    setShowUndoButton(false)
  }

  // Compute label width based on the longest label
  const labelWidth = [
    t('assistants.presets.add.name.label'),
    t('assistants.presets.add.prompt.label'),
    t('assistants.presets.add.knowledge_base.label')
  ]
    .map((labelText) => stringWidth(labelText) * 8)
    .reduce((maxWidth, currentWidth) => Math.max(maxWidth, currentWidth), 80)

  const updateUnsavedChanges = () => {
    setHasUnsavedChanges(name?.trim() !== '' || prompt?.trim() !== '' || !!emoji)
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent style={{ maxWidth: 600 }} onPointerDownOutside={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle>{t('assistants.presets.add.title')}</DialogTitle>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            handleSubmit()
          }}
          style={{ marginTop: 10 }}>
          {/* Emoji row */}
          <div style={{ display: 'flex', alignItems: 'center', marginBottom: 16 }}>
            <span style={{ flex: `0 0 ${labelWidth}px`, fontWeight: 500 }}>Emoji</span>
            <Popover>
              <PopoverTrigger asChild>
                <Button>
                  {emoji && <span style={{ fontSize: 20 }}>{emoji}</span>}
                  {t('common.select')}
                </Button>
              </PopoverTrigger>
              <PopoverContent>
                <EmojiPicker
                  onEmojiClick={(selectedEmoji) => {
                    setEmoji(selectedEmoji)
                    setHasUnsavedChanges(true)
                  }}
                />
              </PopoverContent>
            </Popover>
          </div>
          {/* Name row */}
          <div style={{ display: 'flex', alignItems: 'center', marginBottom: 16 }}>
            <span style={{ flex: `0 0 ${labelWidth}px`, fontWeight: 500 }}>
              {t('assistants.presets.add.name.label')}
            </span>
            <Input
              placeholder={t('assistants.presets.add.name.placeholder')}
              spellCheck={false}
              value={name}
              onChange={(e) => {
                setName(e.target.value)
                updateUnsavedChanges()
              }}
              style={{ flex: 1 }}
            />
          </div>
          {/* Prompt row */}
          <div style={{ position: 'relative', display: 'flex', alignItems: 'flex-start', marginBottom: 16 }}>
            <span style={{ flex: `0 0 ${labelWidth}px`, fontWeight: 500, paddingTop: 8 }}>
              {t('assistants.presets.add.prompt.label')}
            </span>
            <div style={{ flex: 1, position: 'relative' }}>
              <Textarea.Input
                placeholder={t('assistants.presets.add.prompt.placeholder')}
                spellCheck={false}
                rows={10}
                value={prompt}
                onChange={(e) => {
                  setPrompt(e.target.value)
                  setShowUndoButton(false)
                  updateUnsavedChanges()
                }}
              />
              <TokenCount>Tokens: {tokenCount}</TokenCount>
              <Button
                size="icon-sm"
                onClick={handleGenerateButtonClick}
                style={{ position: 'absolute', top: 8, right: 8 }}
                disabled={loading}>
                {loading ? <LoaderCircle className="animate-spin" /> : <Zap />}
              </Button>
              {showUndoButton && (
                <Button
                  size="icon-sm"
                  onClick={handleUndoButtonClick}
                  style={{ position: 'absolute', top: 8, right: 48 }}>
                  <RotateCcw />
                </Button>
              )}
            </div>
          </div>
          {/* Knowledge base row */}
          {showKnowledgeIcon && (
            <div style={{ display: 'flex', alignItems: 'center', marginBottom: 16 }}>
              <span style={{ flex: `0 0 ${labelWidth}px`, fontWeight: 500 }}>
                {t('assistants.presets.add.knowledge_base.label')}
              </span>
              <Combobox
                options={knowledgeOptions}
                value={knowledgeBaseIds}
                onChange={(value) => setKnowledgeBaseIds(value as string[])}
                placeholder={t('assistants.presets.add.knowledge_base.placeholder')}
                multiple
              />
            </div>
          )}
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={handleCancel}>
            {t('common.cancel')}
          </Button>
          <Button onClick={handleSubmit}>{t('assistants.presets.add.title')}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

const TokenCount = styled.div`
  position: absolute;
  bottom: 8px;
  right: 8px;
  background-color: var(--color-background-soft);
  padding: 2px 8px;
  border-radius: 4px;
  font-size: 12px;
  color: var(--color-text-2);
  user-select: none;
`

export default class AddAssistantPresetPopup {
  static topviewId = 0
  static hide() {
    TopView.hide('AddAssistantPresetPopup')
  }
  static show() {
    return new Promise<AssistantPreset | null>((resolve) => {
      TopView.show(
        <PopupContainer
          resolve={(v) => {
            resolve(v)
            this.hide()
          }}
        />,
        'AddAssistantPresetPopup'
      )
    })
  }
}
