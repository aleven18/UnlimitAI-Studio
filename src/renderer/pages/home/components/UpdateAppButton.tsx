import { Button } from '@cherrystudio/ui'
import UpdateDialogPopup from '@renderer/components/Popups/UpdateDialogPopup'
import { useAppUpdateState } from '@renderer/hooks/useAppUpdate'
import { useSettings } from '@renderer/hooks/useSettings'
import { RefreshCw } from 'lucide-react'
import type { FC } from 'react'
import { useTranslation } from 'react-i18next'
import styled from 'styled-components'

const UpdateAppButton: FC = () => {
  const { appUpdateState } = useAppUpdateState()
  const { autoCheckUpdate } = useSettings()
  const { t } = useTranslation()

  if (!appUpdateState) {
    return null
  }

  if (!appUpdateState.downloaded || !autoCheckUpdate) {
    return null
  }

  if (appUpdateState.ignore) {
    return null
  }

  const handleOpenUpdateDialog = () => {
    void UpdateDialogPopup.show({ releaseInfo: appUpdateState.info || null })
  }

  return (
    <Container>
      <UpdateButton className="nodrag" onClick={handleOpenUpdateDialog} variant="outline" size="sm">
        <RefreshCw />
        {t('button.update_available')}
      </UpdateButton>
    </Container>
  )
}

const Container = styled.div``

const UpdateButton = styled(Button)`
  border-radius: 24px;
  font-size: 12px;
`

export default UpdateAppButton
