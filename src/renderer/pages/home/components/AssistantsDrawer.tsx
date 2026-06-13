import { TopView } from '@renderer/components/TopView'
import { isMac } from '@renderer/config/constant'
import { useTimer } from '@renderer/hooks/useTimer'
import type { Assistant, Topic } from '@renderer/types'
import { Drawer, DrawerContent } from '@cherrystudio/ui'
import { useState } from 'react'

import HomeTabs from '../Tabs'

interface ShowParams {
  activeAssistant: Assistant
  setActiveAssistant: (assistant: Assistant) => void
  activeTopic: Topic
  setActiveTopic: (topic: Topic) => void
}

interface Props extends ShowParams {
  resolve: (data: unknown) => void
}

const PopupContainer: React.FC<Props> = ({
  activeAssistant,
  setActiveAssistant,
  activeTopic,
  setActiveTopic,
  resolve
}) => {
  const [open, setOpen] = useState(true)
  const { setTimeoutTimer } = useTimer()

  const onClose = () => {
    setOpen(false)
    setTimeoutTimer('onClose', resolve, 300)
  }

  AssistantsDrawer.hide = onClose

  return (
    <Drawer direction="left" open={open} onOpenChange={(v) => !v && onClose()}>
      <DrawerContent
        className="sm:max-w-[var(--assistants-width)] flex p-0"
        style={{
          paddingTop: isMac ? 'var(--navbar-height)' : 0,
          height: 'calc(100vh - var(--navbar-height))',
          overflow: 'hidden',
          backgroundColor: 'var(--color-background-opacity)'
        }}
        showCloseButton={false}>
        <HomeTabs
          activeAssistant={activeAssistant}
          activeTopic={activeTopic}
          setActiveAssistant={(assistant) => {
            setActiveAssistant(assistant)
            onClose()
          }}
          setActiveTopic={(topic) => {
            setActiveTopic(topic)
            onClose()
          }}
          position="left"
        />
      </DrawerContent>
    </Drawer>
  )
}

const TopViewKey = 'AssistantsDrawer'

export default class AssistantsDrawer {
  static topviewId = 0
  static hide() {
    TopView.hide(TopViewKey)
  }
  static show(props: ShowParams) {
    return new Promise<void>((resolve) => {
      TopView.show(
        <PopupContainer
          {...props}
          resolve={(v) => {
            resolve(v)
            TopView.hide(TopViewKey)
          }}
        />,
        TopViewKey
      )
    })
  }
}
