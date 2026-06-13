import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuItemContent,
  ContextMenuSeparator,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
  ContextMenuTrigger,
  MenuDivider,
  MenuItem,
  MenuList,
  Popover,
  PopoverContent,
  PopoverTrigger
} from '@cherrystudio/ui'
import { usePreference } from '@data/hooks/usePreference'
import AssistantAvatar from '@renderer/components/Avatar/AssistantAvatar'
import { CopyIcon, DeleteIcon, EditIcon } from '@renderer/components/Icons'
import PromptPopup from '@renderer/components/Popups/PromptPopup'
import { useAssistant, useAssistants } from '@renderer/hooks/useAssistant'
import { useTags } from '@renderer/hooks/useTagsLegacy'
import AssistantSettingsPopup from '@renderer/pages/home/AssistantSettings'
import { EVENT_NAMES, EventEmitter } from '@renderer/services/EventService'
import type { Assistant } from '@renderer/types'
import { cn, uuid } from '@renderer/utils'
import { hasTopicPendingRequests } from '@renderer/utils/queue'
import type { AssistantTabSortType } from '@shared/data/preference/preferenceTypes'
import omit from 'lodash/omit'
import {
  AlignJustify,
  ArrowDownAZ,
  ArrowUpAZ,
  BrushCleaning,
  Check,
  MoreVertical,
  Plus,
  Save,
  Settings2,
  Smile,
  Tag,
  Tags
} from 'lucide-react'
import type { FC, PropsWithChildren } from 'react'
import { memo, useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import * as tinyPinyin from 'tiny-pinyin'

import AssistantTagsPopup from './AssistantTagsPopup'

interface AssistantItemProps {
  assistant: Assistant
  isActive: boolean
  sortBy: AssistantTabSortType
  onSwitch: (assistant: Assistant) => void
  onDelete: (assistant: Assistant) => void
  onCreateDefaultAssistant: () => void
  addPreset: (agent: unknown) => void
  copyAssistant: (assistant: Assistant) => void
  onTagClick?: (tag: string) => void
  handleSortByChange?: (sortType: AssistantTabSortType) => void
  sortByPinyinAsc?: () => void
  sortByPinyinDesc?: () => void
}

const AssistantItem: FC<AssistantItemProps> = ({
  assistant,
  isActive,
  sortBy,
  onSwitch,
  onDelete,
  addPreset,
  copyAssistant,
  handleSortByChange,
  sortByPinyinAsc: externalSortByPinyinAsc,
  sortByPinyinDesc: externalSortByPinyinDesc
}) => {
  const [, setAssistantIconType] = usePreference('assistant.icon_type')
  const [clickAssistantToShowTopic] = usePreference('assistant.click_to_show_topic')
  const [topicPosition] = usePreference('topic.position')

  const { t } = useTranslation()
  const { allTags } = useTags()
  const { removeAllTopics } = useAssistant(assistant.id)
  const { assistants, updateAssistants } = useAssistants()

  const [isPending, setIsPending] = useState(false)
  const [isHovered, setIsHovered] = useState(false)

  useEffect(() => {
    if (isActive) {
      setIsPending(false)
      return
    }

    const hasPending = assistant.topics.some((topic) => hasTopicPendingRequests(topic.id))
    setIsPending(hasPending)
  }, [isActive, assistant.topics])

  // Local sort functions
  const localSortByPinyinAsc = useCallback(() => {
    updateAssistants(sortAssistantsByPinyin(assistants, true))
  }, [assistants, updateAssistants])

  const localSortByPinyinDesc = useCallback(() => {
    updateAssistants(sortAssistantsByPinyin(assistants, false))
  }, [assistants, updateAssistants])

  // Use external sort functions if provided, otherwise use local ones
  const sortByPinyinAsc = externalSortByPinyinAsc || localSortByPinyinAsc
  const sortByPinyinDesc = externalSortByPinyinDesc || localSortByPinyinDesc

  const handleSwitch = useCallback(async () => {
    if (clickAssistantToShowTopic) {
      if (topicPosition === 'left') {
        void EventEmitter.emit(EVENT_NAMES.SWITCH_TOPIC_SIDEBAR)
      }
    }
    onSwitch(assistant)
  }, [clickAssistantToShowTopic, onSwitch, assistant, topicPosition])

  const assistantName = useMemo(() => assistant.name || t('chat.default.name'), [assistant.name, t])
  const fullAssistantName = useMemo(
    () => (assistant.emoji ? `${assistant.emoji} ${assistantName}` : assistantName),
    [assistant.emoji, assistantName]
  )

  const handleMenuButtonClick = useCallback((e: React.MouseEvent) => {
    e.stopPropagation()
  }, [])

  const handleEdit = useCallback(() => AssistantSettingsPopup.show({ assistant }), [assistant])

  const handleDuplicate = useCallback(async () => {
    const _assistant = copyAssistant(assistant) as Assistant | undefined
    if (_assistant) onSwitch(_assistant)
  }, [assistant, copyAssistant, onSwitch])

  const handleClear = useCallback(() => {
    window.modal.confirm({
      title: t('assistants.clear.title'),
      content: t('assistants.clear.content'),
      centered: true,
      okButtonProps: { danger: true },
      onOk: removeAllTopics
    })
  }, [t, removeAllTopics])

  const handleSaveToAgent = useCallback(() => {
    const preset = omit(assistant, ['model'])
    preset.id = uuid()
    preset.type = 'agent'
    addPreset(preset)
    window.toast.success(t('assistants.save.success'))
  }, [assistant, addPreset, t])

  const handleSwitchView = useCallback(() => {
    handleSortByChange?.(sortBy === 'list' ? 'tags' : 'list')
  }, [sortBy, handleSortByChange])

  const handleDelete = useCallback(() => {
    window.modal.confirm({
      title: t('assistants.delete.title'),
      content: t('assistants.delete.content'),
      centered: true,
      okButtonProps: { danger: true },
      onOk: () => onDelete(assistant)
    })
  }, [t, onDelete, assistant])

  const handleAddTag = useCallback(async () => {
    const tagName = await PromptPopup.show({ title: t('assistants.tags.add'), message: '' })
    if (tagName && tagName.trim()) {
      updateAssistants(assistants.map((a) => (a.id === assistant.id ? { ...a, tags: [tagName.trim()] } : a)))
    }
  }, [t, assistants, assistant.id, updateAssistants])

  const handleManageTags = useCallback(() => {
    void AssistantTagsPopup.show({ title: t('assistants.tags.manage') })
  }, [t])

  const popoverMenu = (
    <MenuList>
      <MenuItem
        icon={<EditIcon size={14} />}
        label={t('assistants.edit.title')}
        onClick={() => AssistantSettingsPopup.show({ assistant })}
      />
      <MenuItem
        icon={<CopyIcon size={14} />}
        label={t('assistants.copy.title')}
        onClick={async () => {
          const _assistant = copyAssistant(assistant)
          if (_assistant) onSwitch(_assistant)
        }}
      />
      <MenuItem
        icon={<BrushCleaning size={14} />}
        label={t('assistants.clear.title')}
        onClick={() => {
          window.modal.confirm({
            title: t('assistants.clear.title'),
            content: t('assistants.clear.content'),
            centered: true,
            okButtonProps: { danger: true },
            onOk: removeAllTopics
          })
        }}
      />
      <MenuItem
        icon={<Save size={14} />}
        label={t('assistants.save.title')}
        onClick={async () => {
          const preset = omit(assistant, ['model'])
          preset.id = uuid()
          preset.type = 'agent'
          addPreset(preset)
          window.toast.success(t('assistants.save.success'))
        }}
      />
      <MenuDivider />
      <MenuItem icon={<Smile size={14} />} label={t('assistants.icon.type')} />
      <MenuItem label={t('settings.assistant.icon.type.model')} onClick={() => setAssistantIconType('model')} />
      <MenuItem label={t('settings.assistant.icon.type.emoji')} onClick={() => setAssistantIconType('emoji')} />
      <MenuItem label={t('settings.assistant.icon.type.none')} onClick={() => setAssistantIconType('none')} />
      <MenuDivider />
      <MenuItem icon={<Plus size={14} />} label={t('assistants.tags.manage')} />
      {allTags.map((tag) => (
        <MenuItem
          key={`all-tag-${tag}`}
          icon={assistant.tags?.includes(tag) ? <Check size={14} /> : <Tag size={14} />}
          label={tag}
          onClick={() => handleTagOperation(tag, assistant, assistants, updateAssistants)}
        />
      ))}
      {allTags.length > 0 && <MenuDivider />}
      <MenuItem
        icon={<Plus size={14} />}
        label={t('assistants.tags.add')}
        onClick={async () => {
          const tagName = await PromptPopup.show({ title: t('assistants.tags.add'), message: '' })
          if (tagName && tagName.trim()) {
            updateAssistants(assistants.map((a) => (a.id === assistant.id ? { ...a, tags: [tagName.trim()] } : a)))
          }
        }}
      />
      {allTags.length > 0 && (
        <MenuItem
          icon={<Settings2 size={14} />}
          label={t('assistants.tags.manage')}
          onClick={() => void AssistantTagsPopup.show({ title: t('assistants.tags.manage') })}
        />
      )}
      <MenuDivider />
      <MenuItem
        icon={sortBy === 'list' ? <Tags size={14} /> : <AlignJustify size={14} />}
        label={sortBy === 'list' ? t('assistants.list.showByTags') : t('assistants.list.showByList')}
        onClick={() => handleSortByChange?.(sortBy === 'list' ? 'tags' : 'list')}
      />
      <MenuItem icon={<ArrowDownAZ size={14} />} label={t('common.sort.pinyin.asc')} onClick={sortByPinyinAsc} />
      <MenuItem icon={<ArrowUpAZ size={14} />} label={t('common.sort.pinyin.desc')} onClick={sortByPinyinDesc} />
      <MenuDivider />
      <MenuItem
        icon={<DeleteIcon size={14} className="lucide-custom" />}
        label={t('common.delete')}
        onClick={() => {
          window.modal.confirm({
            title: t('assistants.delete.title'),
            content: t('assistants.delete.content'),
            centered: true,
            okButtonProps: { danger: true },
            onOk: () => onDelete(assistant)
          })
        }}
      />
    </MenuList>
  )

  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>
        <Container
          onClick={handleSwitch}
          isActive={isActive}
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => setIsHovered(false)}>
          <AssistantNameRow className="name" title={fullAssistantName}>
            <AssistantAvatar
              assistant={assistant}
              size={24}
              className={isPending && !isActive ? 'animation-pulse' : ''}
            />
            <AssistantName className="text-nowrap">{assistantName}</AssistantName>
          </AssistantNameRow>
          {(isActive || isHovered) && (
            <Popover>
              <PopoverTrigger asChild>
                <MenuButton onClick={handleMenuButtonClick}>
                  <MoreVertical size={14} className="text-foreground-secondary" />
                </MenuButton>
              </PopoverTrigger>
              <PopoverContent onPointerDown={(e) => e.stopPropagation()}>{popoverMenu}</PopoverContent>
            </Popover>
          )}
        </Container>
      </ContextMenuTrigger>
      <ContextMenuContent>
        <ContextMenuItem onSelect={handleEdit}>
          <ContextMenuItemContent icon={<EditIcon size={14} />}>{t('assistants.edit.title')}</ContextMenuItemContent>
        </ContextMenuItem>
        <ContextMenuItem onSelect={handleDuplicate}>
          <ContextMenuItemContent icon={<CopyIcon size={14} />}>{t('assistants.copy.title')}</ContextMenuItemContent>
        </ContextMenuItem>
        <ContextMenuItem onSelect={handleClear}>
          <ContextMenuItemContent icon={<BrushCleaning size={14} />}>
            {t('assistants.clear.title')}
          </ContextMenuItemContent>
        </ContextMenuItem>
        <ContextMenuItem onSelect={handleSaveToAgent}>
          <ContextMenuItemContent icon={<Save size={14} />}>{t('assistants.save.title')}</ContextMenuItemContent>
        </ContextMenuItem>
        <ContextMenuSub>
          <ContextMenuSubTrigger>
            <Smile size={14} />
            {t('assistants.icon.type')}
          </ContextMenuSubTrigger>
          <ContextMenuSubContent>
            <ContextMenuItem onSelect={() => setAssistantIconType('model')}>
              {t('settings.assistant.icon.type.model')}
            </ContextMenuItem>
            <ContextMenuItem onSelect={() => setAssistantIconType('emoji')}>
              {t('settings.assistant.icon.type.emoji')}
            </ContextMenuItem>
            <ContextMenuItem onSelect={() => setAssistantIconType('none')}>
              {t('settings.assistant.icon.type.none')}
            </ContextMenuItem>
          </ContextMenuSubContent>
        </ContextMenuSub>
        <ContextMenuSeparator />
        <ContextMenuSub>
          <ContextMenuSubTrigger>
            <Plus size={14} />
            {t('assistants.tags.manage')}
          </ContextMenuSubTrigger>
          <ContextMenuSubContent>
            {allTags.map((tag) => (
              <ContextMenuItem
                key={`all-tag-${tag}`}
                onSelect={() => handleTagOperation(tag, assistant, assistants, updateAssistants)}>
                <ContextMenuItemContent icon={assistant.tags?.includes(tag) ? <Check size={14} /> : <Tag size={14} />}>
                  {tag}
                </ContextMenuItemContent>
              </ContextMenuItem>
            ))}
            {allTags.length > 0 && <ContextMenuSeparator />}
            <ContextMenuItem onSelect={handleAddTag}>
              <ContextMenuItemContent icon={<Plus size={14} />}>{t('assistants.tags.add')}</ContextMenuItemContent>
            </ContextMenuItem>
            {allTags.length > 0 && (
              <ContextMenuItem onSelect={handleManageTags}>
                <ContextMenuItemContent icon={<Settings2 size={14} />}>
                  {t('assistants.tags.manage')}
                </ContextMenuItemContent>
              </ContextMenuItem>
            )}
          </ContextMenuSubContent>
        </ContextMenuSub>
        <ContextMenuItem onSelect={handleSwitchView}>
          <ContextMenuItemContent icon={sortBy === 'list' ? <Tags size={14} /> : <AlignJustify size={14} />}>
            {sortBy === 'list' ? t('assistants.list.showByTags') : t('assistants.list.showByList')}
          </ContextMenuItemContent>
        </ContextMenuItem>
        <ContextMenuItem onSelect={sortByPinyinAsc}>
          <ContextMenuItemContent icon={<ArrowDownAZ size={14} />}>
            {t('common.sort.pinyin.asc')}
          </ContextMenuItemContent>
        </ContextMenuItem>
        <ContextMenuItem onSelect={sortByPinyinDesc}>
          <ContextMenuItemContent icon={<ArrowUpAZ size={14} />}>{t('common.sort.pinyin.desc')}</ContextMenuItemContent>
        </ContextMenuItem>
        <ContextMenuSeparator />
        <ContextMenuItem variant="destructive" onSelect={handleDelete}>
          <ContextMenuItemContent icon={<DeleteIcon size={14} className="lucide-custom" />}>
            {t('common.delete')}
          </ContextMenuItemContent>
        </ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  )
}

// 提取排序相关的工具函数
const sortAssistantsByPinyin = (assistants: Assistant[], isAscending: boolean) => {
  return [...assistants].sort((a, b) => {
    const pinyinA = tinyPinyin.convertToPinyin(a.name, '', true)
    const pinyinB = tinyPinyin.convertToPinyin(b.name, '', true)
    return isAscending ? pinyinA.localeCompare(pinyinB) : pinyinB.localeCompare(pinyinA)
  })
}

// 提取标签相关的操作函数
const handleTagOperation = (
  tag: string,
  assistant: Assistant,
  assistants: Assistant[],
  updateAssistants: (assistants: Assistant[]) => void
) => {
  const removeTag = () => updateAssistants(assistants.map((a) => (a.id === assistant.id ? { ...a, tags: [] } : a)))
  const addTag = () => updateAssistants(assistants.map((a) => (a.id === assistant.id ? { ...a, tags: [tag] } : a)))
  const hasTag = assistant.tags?.includes(tag)
  hasTag ? removeTag() : addTag()
}

const Container = ({
  children,
  isActive,
  className,
  ...props
}: PropsWithChildren<{ isActive?: boolean } & React.HTMLAttributes<HTMLDivElement>>) => (
  <div
    {...props}
    className={cn(
      'relative flex h-9.25 w-[calc(var(--assistants-width)-20px)] cursor-pointer flex-row justify-between rounded-(--list-item-border-radius) border-[0.5px] border-transparent px-2',
      !isActive && 'hover:bg-(--color-list-item-hover)',
      isActive && 'bg-(--color-list-item) shadow-[0_1px_2px_0_rgba(0,0,0,0.05)]',
      className
    )}>
    {children}
  </div>
)

const AssistantNameRow = ({
  children,
  className,
  ...props
}: PropsWithChildren<{} & React.HTMLAttributes<HTMLDivElement>>) => (
  <div
    {...props}
    className={cn('flex min-w-0 flex-1 flex-row items-center gap-2 text-(--color-text) text-[13px]', className)}>
    {children}
  </div>
)

const AssistantName = ({
  children,
  className,
  ...props
}: PropsWithChildren<{} & React.HTMLAttributes<HTMLDivElement>>) => (
  <div
    {...props}
    className={cn('min-w-0 flex-1 overflow-hidden text-ellipsis whitespace-nowrap text-[13px]', className)}>
    {children}
  </div>
)

const MenuButton = ({
  children,
  className,
  ...props
}: PropsWithChildren<{} & React.HTMLAttributes<HTMLDivElement>>) => (
  <div
    {...props}
    className={cn(
      'absolute top-1.5 right-2.25 flex h-5.5 min-h-5.5 min-w-5.5 flex-row items-center justify-center rounded-[11px] border-(--color-border) border-[0.5px] bg-(--color-background) px-1.25',
      className
    )}>
    {children}
  </div>
)

export default memo(AssistantItem)
