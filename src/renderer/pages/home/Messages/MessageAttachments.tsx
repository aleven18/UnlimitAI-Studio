import { useAttachment } from '@renderer/hooks/useAttachment'
import FileManager from '@renderer/services/FileManager'
import type { FileMessageBlock } from '@renderer/types/newMessage'
import { parseFileTypes } from '@renderer/utils'
import { t } from 'i18next'
import type { FC } from 'react'
import styled from 'styled-components'

interface Props {
  block: FileMessageBlock
}

const MessageAttachments: FC<Props> = ({ block }) => {
  const { preview } = useAttachment()
  if (!block.file) {
    return null
  }

  const fileName = FileManager.formatFileName(block.file)
  const filePath = FileManager.getSafePath(block.file)

  const handleClick = () => {
    const fileType = parseFileTypes(block.file.type)
    if (fileType === null) {
      window.modal.error({ content: t('files.preview.error'), centered: true })
      return
    }
    void preview(filePath, fileName, fileType, block.file.ext)
  }

  return (
    <Container style={{ marginTop: 2, marginBottom: 8 }} className="message-attachments">
      <FileLink onClick={handleClick} title={fileName}>
        {fileName}
      </FileLink>
    </Container>
  )
}

const Container = styled.div`
  display: flex;
  flex-direction: row;
  gap: 10px;
  margin-top: 8px;
`

const FileLink = styled.span`
  max-width: 220px;
  display: inline-block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  cursor: pointer;
  color: var(--color-primary);
  &:hover {
    text-decoration: underline;
  }
`

export default MessageAttachments
