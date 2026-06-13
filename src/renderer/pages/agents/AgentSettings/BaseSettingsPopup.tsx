import { Alert, Center, Dialog, DialogContent, MenuItem, MenuList, Spinner } from '@cherrystudio/ui'
import type { ReactNode } from 'react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { LeftMenu, Settings, settingsModalStyles } from './shared'

export type SettingsPopupTab =
  | 'essential'
  | 'prompt'
  | 'permission-mode'
  | 'tools-mcp'
  | 'mcp'
  | 'advanced'
  | 'plugins'
  | 'installed'

export type SettingsMenuItem = {
  key: SettingsPopupTab
  label: string
  icon?: ReactNode
}

interface BaseSettingsPopupProps {
  isLoading: boolean
  error: Error | null
  initialTab?: SettingsPopupTab
  onClose: () => void
  titleContent: ReactNode
  menuItems: SettingsMenuItem[]
  renderTabContent: (tab: SettingsPopupTab) => ReactNode
}

export const BaseSettingsPopup: React.FC<BaseSettingsPopupProps> = ({
  isLoading,
  error,
  initialTab = 'essential',
  onClose,
  titleContent,
  menuItems,
  renderTabContent
}) => {
  const [open, setOpen] = useState(true)
  const { t } = useTranslation()
  const [menu, setMenu] = useState<SettingsPopupTab>(initialTab)

  const handleClose = () => {
    setOpen(false)
  }

  const handleOpenChange = (isOpen: boolean) => {
    if (!isOpen) {
      setOpen(false)
      onClose()
    }
  }

  const renderContent = () => {
    if (isLoading) {
      return (
        <Center className="flex-1">
          <Spinner text={t('common.loading')} />
        </Center>
      )
    }

    if (error) {
      return (
        <Center className="flex-1">
          <Alert type="error" message={t('agent.get.error.failed')} />
        </Center>
      )
    }

    return (
      <div className="flex w-full flex-1">
        <LeftMenu>
          <MenuList className="w-[220px] p-1.25 pt-1.75">
            {menuItems.map((item) => (
              <MenuItem
                key={item.key}
                label={item.label}
                icon={item.icon}
                active={menu === item.key}
                className="mb-1.75 font-medium last:mb-0"
                onClick={() => setMenu(item.key)}
              />
            ))}
          </MenuList>
        </LeftMenu>
        <Settings>{renderTabContent(menu)}</Settings>
      </div>
    )
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        style={settingsModalStyles.content}
        className="[&>div:nth-child(2)]:text-sm"
        showCloseButton
        onPointerDownOutside={(e) => {
          if (menu === 'prompt') {
            e.preventDefault()
          }
        }}
        overlayClassName="bg-[var(--color-bg-mask)]">
        <div
          style={{
            padding: '10px 15px',
            paddingRight: '32px',
            borderBottom: '0.5px solid var(--color-border)',
            margin: 0,
            borderRadius: 0
          }}>
          {titleContent}
        </div>
        <div style={{ padding: 0, display: 'flex', flex: 1 }}>{renderContent()}</div>
      </DialogContent>
    </Dialog>
  )
}
