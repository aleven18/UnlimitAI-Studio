import { Badge } from '@cherrystudio/ui'
import type { FC } from 'react'
import { useTranslation } from 'react-i18next'

import type { Panel } from '../hooks/useScriptGeneration'

interface PanelCardProps {
  panel: Panel
  sequence: number
}

const PanelCard: FC<PanelCardProps> = ({ panel, sequence }) => {
  const { t } = useTranslation()

  return (
    <div className="rounded-lg border bg-white p-4 shadow-sm transition-shadow hover:shadow-md">
      {/* Sequence badge */}
      <div className="mb-2 flex items-center gap-2">
        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-blue-100 font-bold text-blue-700 text-xs">
          {sequence}
        </span>
        {panel.shotType && <Badge variant="secondary">{panel.shotType}</Badge>}
      </div>

      {/* Scene description (truncated) */}
      <p className="mb-3 line-clamp-3 text-gray-700 text-sm">{panel.sceneDescription}</p>

      {/* Dialogue list */}
      {panel.dialogue && panel.dialogue.length > 0 && (
        <div className="mb-2 space-y-1">
          {panel.dialogue.map((line, idx) => (
            <div key={idx} className="text-xs">
              <span className="font-semibold text-gray-800">{line.speaker}：</span>
              <span className="text-gray-600">{line.text}</span>
            </div>
          ))}
        </div>
      )}

      {/* Emotion badge */}
      {panel.emotion && (
        <Badge variant="outline" className="mt-1">
          {panel.emotion}
        </Badge>
      )}
    </div>
  )
}

export default PanelCard
