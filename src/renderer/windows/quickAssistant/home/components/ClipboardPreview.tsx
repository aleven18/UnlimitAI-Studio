import { X } from 'lucide-react'
import CopyIcon from '@renderer/components/Icons/CopyIcon'
import type { FC } from 'react'
import styled from 'styled-components'

interface ClipboardPreviewProps {
  referenceText: string
  clearClipboard: () => void
  t: (key: string) => string
}

const ClipboardPreview: FC<ClipboardPreviewProps> = ({ referenceText, clearClipboard, t }) => {
  if (!referenceText) return null

  return (
    <Container>
      <ClipboardContent>
        <CopyIcon style={{ fontSize: '14px', flexShrink: 0, cursor: 'pointer' }} className="nodrag" />
        <EllipsisParagraph style={{ margin: '0 12px', fontSize: 12, flex: 1, minWidth: 0 }} className="nodrag">
          {referenceText || t('quickAssistant.clipboard.empty')}
        </EllipsisParagraph>
        <CloseButton onClick={clearClipboard} className="nodrag">
          <X size={14} />
        </CloseButton>
      </ClipboardContent>
    </Container>
  )
}

const Container = styled.div`
  padding: 12px;
  background-color: var(--color-background-opacity);
  border-radius: 8px;
  margin-bottom: 10px;
`
const ClipboardContent = styled.div`
  display: flex;
  align-items: center;
  width: 100%;
  color: var(--color-text-secondary);
`

const EllipsisParagraph = styled.p`
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  text-overflow: ellipsis;
`

const CloseButton = styled.button`
  background: none;
  border: none;
  color: var(--color-text-secondary);
  cursor: pointer;
  padding: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;

  &:hover {
    color: var(--color-text);
  }
`

export default ClipboardPreview
