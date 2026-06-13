import { Button, Divider, Input, RadioGroup, RadioGroupItem, RowFlex } from '@cherrystudio/ui'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@cherrystudio/ui'
import { TopView } from '@renderer/components/TopView'
import { useAssistantPresets } from '@renderer/hooks/useAssistantPresets'
import { useSettings } from '@renderer/hooks/useSettings'
import { useTimer } from '@renderer/hooks/useTimer'
import { getDefaultModel } from '@renderer/services/AssistantService'
import { EVENT_NAMES, EventEmitter } from '@renderer/services/EventService'
import { useAppDispatch } from '@renderer/store'
import { setAgentssubscribeUrl } from '@renderer/store/settings'
import type { AssistantPreset } from '@renderer/types'
import { uuid } from '@renderer/utils'
import { HelpCircle } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

interface Props {
  resolve: (value: AssistantPreset[] | null) => void
}

const PopupContainer: React.FC<Props> = ({ resolve }) => {
  const [open, setOpen] = useState(true)
  const { t } = useTranslation()
  const { addAssistantPreset } = useAssistantPresets()
  const [importType, setImportType] = useState<'url' | 'file'>('url')
  const [loading, setLoading] = useState(false)
  const [subscribeLoading, setSubscribeLoading] = useState(false)
  const { setTimeoutTimer } = useTimer()
  const dispatch = useAppDispatch()
  const { agentssubscribeUrl } = useSettings()
  const [subscribeUrl, setSubscribeUrl] = useState(agentssubscribeUrl || '')
  const [selectedFile, setSelectedFile] = useState<{ name: string; content: Uint8Array } | null>(null)
  const [urlValue, setUrlValue] = useState('')

  const isImportDisabled = importType === 'url' ? !urlValue.trim() : !selectedFile
  const isSubscribed = !!agentssubscribeUrl

  const handleSelectFile = async () => {
    const result = await window.api.file.open({
      filters: [{ name: t('assistants.presets.import.file_filter'), extensions: ['json'] }]
    })

    if (result) {
      setSelectedFile({ name: result.fileName, content: result.content })
    }
  }

  const onFinish = async () => {
    // Validate before setting loading
    if (importType === 'url' && !urlValue.trim()) {
      window.toast.error(t('assistants.presets.import.error.url_required'))
      return
    }
    if (importType === 'file' && !selectedFile) {
      window.toast.error(t('assistants.presets.import.error.file_required'))
      return
    }

    setLoading(true)
    try {
      let presets: AssistantPreset[] = []

      if (importType === 'url') {
        const response = await fetch(urlValue.trim())
        if (!response.ok) {
          throw new Error(t('assistants.presets.import.error.fetch_failed'))
        }
        const data = await response.json()
        presets = Array.isArray(data) ? data : [data]
      } else {
        presets = JSON.parse(new TextDecoder('utf-8').decode(selectedFile!.content))
        if (!Array.isArray(presets)) {
          presets = [presets]
        }
      }

      // Validate and process agents
      for (const preset of presets) {
        if (!preset.name || !preset.prompt) {
          throw new Error(t('assistants.presets.import.error.invalid_format'))
        }

        const newPreset: AssistantPreset = {
          id: uuid(),
          name: preset.name,
          emoji: preset.emoji || '🤖',
          group: preset.group || [],
          prompt: preset.prompt,
          description: preset.description || '',
          type: 'agent',
          topics: [],
          messages: [],
          defaultModel: getDefaultModel(),
          regularPhrases: preset.regularPhrases || []
        }
        addAssistantPreset(newPreset)
      }

      window.toast.success(t('message.agents.imported', { count: presets.length }))

      setTimeoutTimer('onFinish', () => EventEmitter.emit(EVENT_NAMES.SHOW_ASSISTANTS), 0)
      setOpen(false)
      resolve(presets)
    } catch (error) {
      window.toast.error(error instanceof Error ? error.message : t('message.agents.import.error'))
    } finally {
      setLoading(false)
    }
  }

  const onCancel = () => {
    setOpen(false)
  }

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      resolve(null)
    }
  }

  const handleSubscribeUrlChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSubscribeUrl(e.target.value)
  }

  const handleSubscribe = async () => {
    // If already subscribed, unsubscribe
    if (isSubscribed) {
      dispatch(setAgentssubscribeUrl(''))
      setSubscribeUrl('')
      window.location.reload()
      return
    }

    if (!subscribeUrl.trim()) {
      return
    }

    setSubscribeLoading(true)
    try {
      const response = await fetch(subscribeUrl)
      if (!response.ok) {
        throw new Error(t('assistants.presets.import.error.fetch_failed'))
      }
      dispatch(setAgentssubscribeUrl(subscribeUrl))
      window.location.reload()
    } catch (error) {
      window.toast.error(error instanceof Error ? error.message : t('message.agents.import.error'))
    } finally {
      setSubscribeLoading(false)
    }
  }

  const handleHelpClick = () => {
    window.open('https://docs.unlimitai.org/data-settings/assistants-subscribe', '_blank')
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent style={{ maxWidth: 600 }}>
        <DialogHeader>
          <DialogTitle>{t('assistants.presets.import.title')}</DialogTitle>
        </DialogHeader>
        <div style={{ padding: '0 4px' }}>
          <RowFlex className="items-center gap-[12px]" style={{ width: '100%' }}>
            <RadioGroup value={importType} onValueChange={(value) => setImportType(value as 'url' | 'file')}>
              <RowFlex className="items-center gap-2">
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <RadioGroupItem value="url" />
                  <span>{t('assistants.presets.import.type.url')}</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <RadioGroupItem value="file" />
                  <span>{t('assistants.presets.import.type.file')}</span>
                </label>
              </RowFlex>
            </RadioGroup>

            {importType === 'url' && (
              <Input
                placeholder={t('assistants.presets.import.url_placeholder')}
                value={urlValue}
                onChange={(e) => setUrlValue(e.target.value)}
                style={{ flex: 1 }}
              />
            )}

            {importType === 'file' && (
              <>
                <Button onClick={handleSelectFile}>{t('assistants.presets.import.select_file')}</Button>
                {selectedFile && (
                  <span className="text-foreground-secondary max-w-[200px] truncate" style={{ maxWidth: 200 }}>
                    {selectedFile.name}
                  </span>
                )}
                <div style={{ flex: 1 }} />
              </>
            )}

            <Button variant="default" onClick={onFinish} loading={loading} disabled={isImportDisabled}>
              {t('assistants.presets.import.button')}
            </Button>
          </RowFlex>

          <Divider style={{ margin: '16px 0' }} />

          <RowFlex className="items-center gap-[4px]">
            <span className="shrink-0 text-base font-semibold" style={{ flexShrink: 0, fontSize: 16 }}>
              {t('assistants.presets.import.subscribe.title')}
            </span>
            <HelpCircle
              size={16}
              color="var(--color-icon)"
              onClick={handleHelpClick}
              className="hover:!text-[var(--color-primary)] cursor-pointer transition-colors"
              style={{ flexShrink: 0 }}
            />
          </RowFlex>

          <RowFlex className="items-center gap-[12px]" style={{ marginTop: 10 }}>
            <Input
              type="text"
              value={subscribeUrl}
              onChange={handleSubscribeUrlChange}
              style={{ flex: 1 }}
              placeholder={t('assistants.presets.import.subscribe.url_placeholder')}
            />
            <Button
              variant="default"
              onClick={handleSubscribe}
              loading={subscribeLoading}
              disabled={!subscribeUrl.trim()}>
              {isSubscribed ? t('common.unsubscribe') : t('common.subscribe')}
            </Button>
          </RowFlex>
        </div>
      </DialogContent>
    </Dialog>
  )
}

export default class ImportAssistantPresetPopup {
  static show() {
    return new Promise<AssistantPreset[] | null>((resolve) => {
      TopView.show(
        <PopupContainer
          resolve={(v) => {
            resolve(v)
            this.hide()
          }}
        />,
        'ImportAssistantPresetPopup'
      )
    })
  }

  static hide() {
    TopView.hide('ImportAssistantPresetPopup')
  }
}
