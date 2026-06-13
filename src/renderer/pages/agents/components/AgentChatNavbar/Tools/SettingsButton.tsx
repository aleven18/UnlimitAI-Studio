import NavbarIcon from '@renderer/components/NavbarIcon'
import AgentSettingsTab from '@renderer/pages/agents/AgentSettingsTab'
import { Tooltip } from '@cherrystudio/ui'
import { Drawer, DrawerContent, DrawerDirection } from '@cherrystudio/ui'
import { t } from 'i18next'
import { Settings2 } from 'lucide-react'
import { useState } from 'react'

const SettingsButton = () => {
  const [settingsOpen, setSettingsOpen] = useState(false)

  return (
    <>
      <Tooltip title={t('settings.title')} mouseEnterDelay={0.8}>
        <NavbarIcon onClick={() => setSettingsOpen(true)}>
          <Settings2 size={18} />
        </NavbarIcon>
      </Tooltip>
      <Drawer direction="right" open={settingsOpen} onOpenChange={setSettingsOpen}>
        <DrawerContent
          className="sm:max-w-[var(--assistants-width)] p-0 pt-[var(--navbar-height)]"
          showCloseButton={false}>
          <AgentSettingsTab />
        </DrawerContent>
      </Drawer>
    </>
  )
}

export default SettingsButton
