import { Badge } from '@cherrystudio/ui'
import type { FC } from 'react'

import type { Character } from '../hooks/useScriptGeneration'

interface CharacterCardProps {
  character: Character
}

const CharacterCard: FC<CharacterCardProps> = ({ character }) => {
  return (
    <div className="rounded-lg border bg-white p-4 shadow-sm transition-shadow hover:shadow-md">
      {/* Name */}
      <h3 className="mb-1 font-semibold text-gray-900 text-sm">{character.name}</h3>

      {/* Description */}
      {character.description && <p className="mb-2 line-clamp-2 text-gray-500 text-xs">{character.description}</p>}

      {/* Trait tags */}
      {character.traits && character.traits.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {character.traits.map((trait) => (
            <Badge key={trait} variant="secondary" className="text-xs">
              {trait}
            </Badge>
          ))}
        </div>
      )}
    </div>
  )
}

export default CharacterCard
