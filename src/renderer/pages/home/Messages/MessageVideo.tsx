import { loggerService } from '@renderer/services/LoggerService'
import type { VideoMessageBlock } from '@renderer/types/newMessage'
import type { FC } from 'react'
import { useCallback, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import styled from 'styled-components'

const logger = loggerService.withContext('MessageVideo')
interface Props {
  block: VideoMessageBlock
}

const MessageVideo: FC<Props> = ({ block }) => {
  const videoRef = useRef<HTMLVideoElement>(null)
  const { t } = useTranslation()

  logger.debug(`MessageVideo: ${JSON.stringify(block)}`)

  if (!block.url && !block.filePath) {
    return null
  }

  const handleLoadedMetadata = useCallback(() => {
    const startTime = Math.floor(block.metadata?.startTime ?? 0)
    if (videoRef.current && startTime > 0) {
      videoRef.current.currentTime = startTime
    }
  }, [block.metadata?.startTime])

  const videoSrc = block.filePath ? `file://${block.metadata?.video.path}` : block.url

  if (!videoSrc) {
    logger.warn(`Unsupported video type: ${block.metadata?.type} or missing necessary data.`)
    return <Container>{t('message.video.error.unsupported_type')}</Container>
  }

  return (
    <Container>
      <video
        ref={videoRef}
        src={videoSrc}
        controls
        onLoadedMetadata={handleLoadedMetadata}
        style={{ width: '100%', height: '100%', objectFit: 'contain' }}
      />
    </Container>
  )
}

export default MessageVideo

const Container = styled.div`
  max-width: 560px;
  width: 100%;
  aspect-ratio: 16 / 9;
  height: auto;
  background-color: #000;
`
