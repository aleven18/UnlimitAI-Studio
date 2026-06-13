import { MenuDivider, MenuItem, MenuList, Popover, PopoverContent, PopoverTrigger, Tooltip } from '@cherrystudio/ui'
import { Icon } from '@iconify/react'
import { useExternalApps } from '@renderer/hooks/useExternalApps'
import { buildEditorUrl, getEditorIcon } from '@renderer/utils/editorUtils'
import { getFileIconName } from '@renderer/utils/fileIconName'
import type { ExternalAppInfo } from '@shared/externalApp/types'
import { FolderOpen, MoreHorizontal } from 'lucide-react'
import { memo, useCallback, useMemo } from 'react'
import { useTranslation } from 'react-i18next'

interface ClickableFilePathProps {
  path: string
  displayName?: string
}

export const ClickableFilePath = memo(function ClickableFilePath({ path, displayName }: ClickableFilePathProps) {
  const { t } = useTranslation()
  const { data: externalApps } = useExternalApps()
  const iconName = useMemo(() => getFileIconName(path), [path])

  const availableEditors = useMemo(
    () => externalApps?.filter((app) => app.tags.includes('code-editor')) ?? [],
    [externalApps]
  )

  const openInEditor = useCallback(
    (app: ExternalAppInfo) => {
      window.open(buildEditorUrl(app, path))
    },
    [path]
  )

  const handleOpen = useCallback(
    (e: React.MouseEvent | React.KeyboardEvent) => {
      e.stopPropagation()
      window.api.file.openPath(path).catch(() => {
        window.toast.error(t('chat.input.tools.open_file_error', { path }))
      })
    },
    [path, t]
  )

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        handleOpen(e)
      }
    },
    [handleOpen]
  )

  return (
    <span className="inline-flex items-center gap-0.5">
      <Tooltip title={path} delayDuration={500}>
        <span
          role="link"
          tabIndex={0}
          onClick={handleOpen}
          onKeyDown={handleKeyDown}
          className="inline-flex cursor-pointer items-center gap-1 hover:underline"
          style={{ color: 'var(--color-link)', wordBreak: 'break-all' }}>
          <Icon icon={`material-icon-theme:${iconName}`} className="shrink-0" style={{ fontSize: '1.1em' }} />
          {displayName ?? path}
        </span>
      </Tooltip>
      <Popover>
        <PopoverTrigger asChild>
          <Tooltip title={t('common.more')} delayDuration={500}>
            <MoreHorizontal
              onClick={(e) => e.stopPropagation()}
              className="cursor-pointer rounded px-0.5 opacity-60 hover:bg-black/10 hover:opacity-100"
              style={{ color: 'var(--color-link)', fontSize: '14px' }}
            />
          </Tooltip>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-auto p-1">
          <MenuList>
            <MenuItem
              icon={<FolderOpen size={16} />}
              onClick={() => {
                window.api.file.showInFolder(path).catch(() => {
                  window.toast.error(t('chat.input.tools.file_not_found', { path }))
                })
              }}>
              {t('chat.input.tools.reveal_in_finder')}
            </MenuItem>
            {availableEditors.length > 0 && (
              <>
                <MenuDivider />
                {availableEditors.map((app) => (
                  <MenuItem key={app.id} icon={getEditorIcon(app)} onClick={() => openInEditor(app)}>
                    {app.name}
                  </MenuItem>
                ))}
              </>
            )}
          </MenuList>
        </PopoverContent>
      </Popover>
    </span>
  )
})
