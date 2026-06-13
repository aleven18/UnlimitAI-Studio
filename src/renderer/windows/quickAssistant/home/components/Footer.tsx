import { ArrowLeft, CircleArrowLeft, Copy, LoaderCircle, Pin } from 'lucide-react'
import type { FC } from 'react'
import { useHotkeys } from 'react-hotkeys-hook'
import { useTranslation } from 'react-i18next'
import styled from 'styled-components'

interface FooterProps {
  route: string
  canUseBackspace?: boolean
  loading?: boolean
  setIsPinned: (isPinned: boolean) => void
  isPinned: boolean
  clearClipboard?: () => void
  onEsc: () => void
  onCopy?: () => void
}

const Footer: FC<FooterProps> = ({
  route,
  canUseBackspace,
  loading,
  clearClipboard,
  onEsc,
  setIsPinned,
  isPinned,
  onCopy
}) => {
  const { t } = useTranslation()

  useHotkeys('esc', () => {
    onEsc()
  })

  useHotkeys('c', () => {
    handleCopy()
  })

  const handleCopy = () => {
    if (loading || !onCopy) return
    onCopy()
  }

  return (
    <WindowFooter className="drag">
      <FooterText>
        <StyledTag
          color="var(--color-text-secondary)"
          icon={
            loading ? (
              <LoadingOutlined style={{ fontSize: 12, color: 'var(--color-error)', padding: 0 }} spin />
            ) : (
              <CircleArrowLeft size={14} color="var(--color-text)" />
            )
          }
          className="nodrag"
          onClick={onEsc}>
          {t('quickAssistant.footer.esc', {
            action: loading
              ? t('quickAssistant.footer.esc_pause')
              : route === 'home'
                ? t('quickAssistant.footer.esc_close')
                : t('quickAssistant.footer.esc_back')
          })}
        </StyledTag>
        {route === 'home' && !canUseBackspace && (
          <StyledTag
            color="var(--color-text-secondary)"
            icon={<ArrowLeftOutlined />}
            className="nodrag"
            onClick={() => clearClipboard!()}>
            {t('quickAssistant.footer.backspace_clear')}
          </StyledTag>
        )}
        {route !== 'home' && !loading && (
          <StyledTag
            color="var(--color-text-secondary)"
            icon={<Copy size={14} color="var(--color-text)" />}
            className="nodrag"
            onClick={handleCopy}>
            {t('quickAssistant.footer.copy_last_message')}
          </StyledTag>
        )}
      </FooterText>
      <PinButtonArea onClick={() => setIsPinned(!isPinned)} className="nodrag">
        <Tooltip placement="left" content={t('quickAssistant.tooltip.pin')} delay={800}>
          <Pin
            size={14}
            stroke={isPinned ? 'var(--color-primary)' : 'var(--color-text)'}
            style={{
              transform: isPinned ? 'rotate(40deg)' : 'rotate(0deg)',
              transition: 'transform 0.2s ease-in-out'
            }}
          />
        </Tooltip>
      </PinButtonArea>
    </WindowFooter>
  )
}

const WindowFooter = styled.div`
  display: flex;
  flex-direction: row;
  justify-content: space-between;
  padding: 5px 0;
  color: var(--color-text-secondary);
  font-size: 12px;
`

const FooterText = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--color-text-secondary);
  font-size: 12px;
`

const PinButtonArea = styled.div`
  cursor: pointer;
  display: flex;
  align-items: center;
  margin-right: 5px;
`

const StyledTag = styled(CustomTag)`
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 5px;
  transition: all 0.2s ease-in-out;

  &:hover {
    background-color: var(--color-background-soft);
    color: var(--color-primary);
  }
`

export default Footer
