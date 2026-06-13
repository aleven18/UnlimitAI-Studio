import { Box, Combobox, SegmentedControl, Tooltip } from '@cherrystudio/ui'
import { useAppSelector } from '@renderer/store'
import type { Assistant, AssistantSettings } from '@renderer/types'
import { CircleHelp } from 'lucide-react'
import { useTranslation } from 'react-i18next'

interface Props {
  assistant: Assistant
  updateAssistant: (assistant: Assistant) => void
  updateAssistantSettings: (settings: AssistantSettings) => void
}

const AssistantKnowledgeBaseSettings: React.FC<Props> = ({ assistant, updateAssistant }) => {
  const { t } = useTranslation()

  const knowledgeState = useAppSelector((state) => state.knowledge)
  const knowledgeOptions = knowledgeState.bases.map((base) => ({
    label: base.name,
    value: base.id
  }))

  const onUpdate = (value) => {
    const knowledge_bases = value.map((id) => knowledgeState.bases.find((b) => b.id === id))
    const _assistant = { ...assistant, knowledge_bases }
    updateAssistant(_assistant)
  }

  return (
    <div className="flex flex-1 flex-col overflow-hidden p-1.25">
      <Box className="mb-2 font-bold">{t('common.knowledge_base')}</Box>
      <Combobox
        multiple
        value={assistant.knowledge_bases?.map((b) => b.id)}
        placeholder={t('assistants.presets.add.knowledge_base.placeholder')}
        options={knowledgeOptions}
        onChange={(value) => onUpdate(value as string[])}
        filterOption={(option, search) => option.label.toLowerCase().includes(search.toLowerCase())}
      />
      <div style={{ marginTop: 10 }}>
        <p className="mr-1.25 font-medium">{t('assistants.settings.knowledge_base.recognition.label')}</p>
      </div>
      <div style={{ marginTop: 10 }}>
        <SegmentedControl
          value={assistant.knowledgeRecognition ?? 'off'}
          options={[
            { label: t('assistants.settings.knowledge_base.recognition.off'), value: 'off' },
            {
              label: (
                <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                  {t('assistants.settings.knowledge_base.recognition.on')}
                  <Tooltip content={t('assistants.settings.knowledge_base.recognition.tip')}>
                    <CircleHelp className="cursor-pointer text-foreground-muted" size={15} />
                  </Tooltip>
                </div>
              ),
              value: 'on'
            }
          ]}
          onValueChange={(value) =>
            updateAssistant({
              ...assistant,
              knowledgeRecognition: value as 'off' | 'on'
            })
          }
        />
      </div>
    </div>
  )
}
export default AssistantKnowledgeBaseSettings
