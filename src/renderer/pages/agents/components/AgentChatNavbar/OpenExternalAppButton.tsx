import { Button, MenuItem, MenuList, Popover, PopoverContent, PopoverTrigger, Tooltip } from '@cherrystudio/ui'
import { loggerService } from '@logger'
import { useExternalApps } from '@renderer/hooks/useExternalApps'
import { buildEditorUrl, getEditorIcon } from '@renderer/utils/editorUtils'
import type { ExternalAppInfo } from '@shared/externalApp/types'
import { ChevronDown } from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

const logger = loggerService.withContext('OpenExternalAppButton')

type OpenExternalAppButtonProps = {
  workdir: string
  className?: string
}

const OpenExternalAppButton = ({ workdir, className }: OpenExternalAppButtonProps) => {
  const { t } = useTranslation()
  const { data: externalApps } = useExternalApps()
  const availableEditors = useMemo(() => {
    if (!externalApps) {
      return []
    }
    return externalApps.filter((app) => app.tags.includes('code-editor'))
  }, [externalApps])

  const openInEditor = useCallback(
    (app: ExternalAppInfo) => {
      switch (app.id) {
        case 'vscode':
        case 'cursor':
        case 'zed':
          window.open(buildEditorUrl(app, workdir))
          break
        default:
          logger.error(`Unexpected Error: External app not found: ${app.id}`)
          window.toast.error(`Unexpected Error: External app not found: ${app.id}`)
      }
    },
    [workdir]
  )

  // TODO: migrate it to preferences in v2
  const [selectedEditorId, setSelectedEditorId] = useState<string | null>(null)

  const selectedEditor = useMemo(() => {
    return availableEditors.find((app) => app.id === selectedEditorId) ?? availableEditors[0]
  }, [availableEditors, selectedEditorId])

  const handleMenuClick = (appId: string) => {
    const config = availableEditors.find((app) => app.id === appId)
    if (!config) {
      logger.error(`Unexpected Error: External app not found: ${appId}`)
      window.toast.error(`Unexpected Error: External app not found: ${appId}`)
      return
    }
    setSelectedEditorId(config.id)
    openInEditor(config)
  }

  if (availableEditors.length === 0 || !selectedEditor) {
    return null
  }

  return (
    <div className={`flex ${className ?? ''}`}>
      <Tooltip title={t('common.open_in', { name: selectedEditor.name })} delayDuration={500}>
        <Button onClick={() => openInEditor(selectedEditor)}>{getEditorIcon(selectedEditor)}</Button>
      </Tooltip>
      <Popover>
        <PopoverTrigger asChild>
          <Button>
            <ChevronDown size={14} />
          </Button>
        </PopoverTrigger>
        <PopoverContent align="end" side="bottom">
          <MenuList>
            {availableEditors.map((app) => (
              <MenuItem
                key={app.id}
                icon={getEditorIcon(app)}
                label={app.name}
                onClick={() => handleMenuClick(app.id)}
              />
            ))}
          </MenuList>
        </PopoverContent>
      </Popover>
    </div>
  )
}

export default OpenExternalAppButton
