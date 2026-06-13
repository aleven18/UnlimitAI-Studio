import { OFFICE_PERSONAS, type OfficePersona } from '../personas'

interface PersonaSelectorProps {
  activePersonaId: string
  onSelect: (persona: OfficePersona) => void
}

export function PersonaSelector({ activePersonaId, onSelect }: PersonaSelectorProps) {
  return (
    <div className="flex gap-1.5 overflow-x-auto px-1 py-0.5">
      {OFFICE_PERSONAS.map((persona) => (
        <button
          type="button"
          key={persona.id}
          onClick={() => onSelect(persona)}
          className={`flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs transition-all ${
            activePersonaId === persona.id
              ? 'bg-primary text-primary-foreground shadow-sm'
              : 'bg-white/10 text-white/70 hover:bg-white/20'
          }`}
          title={persona.nameZh}>
          <span>{persona.icon}</span>
          <span>{persona.nameZh}</span>
        </button>
      ))}
    </div>
  )
}
