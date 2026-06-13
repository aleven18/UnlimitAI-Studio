import { Tooltip } from '@cherrystudio/ui'
import NavbarIcon from '@renderer/components/NavbarIcon'
import type { Assistant } from '@renderer/types'
import { Drawer, DrawerContent } from '@cherrystudio/ui'
import { t } from 'i18next'
import { Settings2 } from 'lucide-react'
import type { FC } from 'react'
import { useState } from 'react'

import { AssistantSettingsTab } from './SettingsTab'

interface Props {
  assistant?: Assistant
}

const SettingsButton: FC<Props> = ({ assistant }) => {
  const [settingsOpen, setSettingsOpen] = useState(false)

  return (
    <>
      <Tooltip content={t('settings.title')} delay={800}>
        <NavbarIcon onClick={() => setSettingsOpen(true)}>
          <Settings2 size={18} />
        </NavbarIcon>
      </Tooltip>
      <Drawer direction="right" open={settingsOpen} onOpenChange={setSettingsOpen}>
        <DrawerContent
          className="sm:max-w-[var(--assistants-width)] p-0 pt-[var(--navbar-height)]"
          showCloseButton={false}>
          {assistant && <AssistantSettingsTab assistant={assistant} />}
        </DrawerContent>
      </Drawer>
    </>
  )
}

export default SettingsButton
