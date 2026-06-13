import { Divider, Input, RowFlex, Dialog, DialogContent } from '@cherrystudio/ui'
import { TopView } from '@renderer/components/TopView'
import { useAssistants, useDefaultAssistant } from '@renderer/hooks/useAssistant'
import { useAssistantPresets } from '@renderer/hooks/useAssistantPresets'
import { useTimer } from '@renderer/hooks/useTimer'
import { useSystemAssistantPresets } from '@renderer/pages/store/assistants/presets'
import { createAssistantFromAgent } from '@renderer/services/AssistantService'
import { EVENT_NAMES, EventEmitter } from '@renderer/services/EventService'
import type { Assistant, AssistantPreset } from '@renderer/types'
import { uuid } from '@renderer/utils'

import take from 'lodash/take'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import EmojiIcon from '../EmojiIcon'
import Scrollbar from '../Scrollbar'

interface Props {
  resolve: (value: Assistant | undefined) => void
}

const PopupContainer: React.FC<Props> = ({ resolve }) => {
  const [open, setOpen] = useState(true)
  const { t } = useTranslation()
  const { presets: userPresets } = useAssistantPresets()
  const [searchText, setSearchText] = useState('')
  const { defaultAssistant } = useDefaultAssistant()
  const { assistants, addAssistant } = useAssistants()
  const inputRef = useRef<HTMLInputElement>(null)
  const systemPresets = useSystemAssistantPresets()
  const loadingRef = useRef(false)
  const [selectedIndex, setSelectedIndex] = useState(0)
  const containerRef = useRef<HTMLDivElement>(null)
  const { setTimeoutTimer } = useTimer()

  const presets = useMemo(() => {
    const allPresets = [...userPresets, ...systemPresets] as AssistantPreset[]
    const list = [defaultAssistant, ...allPresets.filter((preset) => !assistants.map((a) => a.id).includes(preset.id))]
    const filtered = searchText
      ? list.filter(
          (preset) =>
            preset.name.toLowerCase().includes(searchText.trim().toLocaleLowerCase()) ||
            preset.description?.toLowerCase().includes(searchText.trim().toLocaleLowerCase())
        )
      : list

    if (searchText.trim()) {
      const newAgent: AssistantPreset = {
        id: 'new',
        name: searchText.trim(),
        prompt: '',
        topics: [],
        type: 'assistant',
        emoji: '⭐️'
      }
      return [newAgent, ...filtered]
    }
    return filtered
  }, [assistants, defaultAssistant, searchText, systemPresets, userPresets])

  // 重置选中索引当搜索或列表内容变更时
  useEffect(() => {
    setSelectedIndex(0)
  }, [presets.length, searchText])

  const onCreateAssistant = useCallback(
    async (preset: AssistantPreset) => {
      if (loadingRef.current) {
        return
      }

      loadingRef.current = true
      let assistant: Assistant

      if (preset.id === 'default') {
        assistant = { ...preset, id: uuid() }
        addAssistant(assistant)
      } else {
        assistant = await createAssistantFromAgent(preset)
      }

      setTimeoutTimer('onCreateAssistant', () => EventEmitter.emit(EVENT_NAMES.SHOW_ASSISTANTS), 0)
      resolve(assistant)
      setOpen(false)
    },
    [setTimeoutTimer, resolve, addAssistant]
  ) // 添加函数内使用的依赖项
  // 键盘导航处理
  useEffect(() => {
    if (!open) return

    const handleKeyDown = (e: KeyboardEvent) => {
      const displayedPresets = take(presets, 100)

      switch (e.key) {
        case 'ArrowDown':
          e.preventDefault()
          setSelectedIndex((prev) => (prev >= displayedPresets.length - 1 ? 0 : prev + 1))
          break
        case 'ArrowUp':
          e.preventDefault()
          setSelectedIndex((prev) => (prev <= 0 ? displayedPresets.length - 1 : prev - 1))
          break
        case 'Enter':
        case 'NumpadEnter':
          // 如果焦点在输入框且有搜索内容，则默认选择第一项
          if (document.activeElement === inputRef.current && searchText.trim()) {
            e.preventDefault()
            void onCreateAssistant(displayedPresets[selectedIndex])
          }
          // 否则选择当前选中项
          else if (selectedIndex >= 0 && selectedIndex < displayedPresets.length) {
            e.preventDefault()
            void onCreateAssistant(displayedPresets[selectedIndex])
          }
          break
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [open, selectedIndex, presets, searchText, onCreateAssistant])

  // 确保选中项在可视区域
  useEffect(() => {
    if (containerRef.current) {
      const presetItems = containerRef.current.querySelectorAll('.agent-item')
      if (presetItems[selectedIndex]) {
        presetItems[selectedIndex].scrollIntoView({
          behavior: 'smooth',
          block: 'nearest'
        })
      }
    }
  }, [selectedIndex])

  const onCancel = () => {
    setOpen(false)
  }

  const onClose = async () => {
    resolve(undefined)
    AddAssistantPopup.hide()
  }

  useEffect(() => {
    if (!open) return

    const timer = setTimeout(() => inputRef.current?.focus(), 0)
    return () => clearTimeout(timer)
  }, [open])

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!v) onCancel()
      }}>
      <DialogContent
        className="sm:max-w-lg rounded-[20px] p-0 overflow-hidden pb-5"
        showCloseButton={false}
        onCloseAutoFocus={onClose}>
        <RowFlex className="mt-[5px] px-3">
          <Input
            ref={inputRef}
            placeholder={t('assistants.search')}
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            autoFocus
            style={{ paddingLeft: 28 }}
          />
        </RowFlex>
        <Divider style={{ margin: 0, marginTop: 4, borderBlockStartWidth: 0.5 }} />
        <Scrollbar ref={containerRef} className="px-3 h-[50vh] mt-2.5">
          {take(presets, 100).map((preset, index) => (
            <div
              key={preset.id}
              onClick={() => onCreateAssistant(preset)}
              className={`agent-item flex flex-row items-center justify-between rounded-lg px-[15px] py-2 mb-2 cursor-pointer overflow-hidden select-none ${preset.id === 'default' ? 'bg-[var(--color-background-mute)]' : ''} ${index === selectedIndex ? 'bg-[var(--color-background-mute)]' : ''} hover:bg-[var(--color-background-mute)]`}
              onMouseEnter={() => setSelectedIndex(index)}>
              <RowFlex className="max-w-full items-center gap-[5px] overflow-hidden">
                <EmojiIcon emoji={preset.emoji || ''} />
                <span className="text-nowrap">{preset.name}</span>
              </RowFlex>
              {preset.id === 'default' && (
                <span className="inline-flex items-center rounded-full bg-green-100 px-2 py-0.5 text-xs text-green-700 dark:bg-green-900/30 dark:text-green-400">
                  {t('assistants.presets.tag.system')}
                </span>
              )}
              {preset.type === 'agent' && (
                <span className="inline-flex items-center rounded-full bg-orange-100 px-2 py-0.5 text-xs text-orange-700 dark:bg-orange-900/30 dark:text-orange-400">
                  {t('assistants.presets.tag.agent')}
                </span>
              )}
              {preset.id === 'new' && (
                <span className="inline-flex items-center rounded-full bg-green-100 px-2 py-0.5 text-xs text-green-700 dark:bg-green-900/30 dark:text-green-400">
                  {t('assistants.presets.tag.new')}
                </span>
              )}
            </div>
          ))}
        </Scrollbar>
      </DialogContent>
    </Dialog>
  )
}

export default class AddAssistantPopup {
  static topviewId = 0
  static hide() {
    TopView.hide('AddAssistantPopup')
  }
  static show() {
    return new Promise<Assistant | undefined>((resolve) => {
      TopView.show(<PopupContainer resolve={resolve} />, 'AddAssistantPopup')
    })
  }
}
