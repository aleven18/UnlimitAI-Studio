import { describe, expect, it } from 'vitest'

import { OFFICE_PERSONAS, getPersonaById } from './personas'

describe('personas', () => {
  it('defines exactly 4 personas', () => {
    expect(OFFICE_PERSONAS).toHaveLength(4)
  })

  it('contains assistant, linglong, nutritionist, and fitness personas', () => {
    const ids = OFFICE_PERSONAS.map((p) => p.id)
    expect(ids).toContain('assistant')
    expect(ids).toContain('linglong')
    expect(ids).toContain('nutritionist')
    expect(ids).toContain('fitness')
  })

  it('each persona has a systemPrompt', () => {
    for (const persona of OFFICE_PERSONAS) {
      expect(persona.systemPrompt).toBeDefined()
      expect(typeof persona.systemPrompt).toBe('string')
      expect(persona.systemPrompt.length).toBeGreaterThan(0)
    }
  })

  it('each persona has a name and nameZh', () => {
    for (const persona of OFFICE_PERSONAS) {
      expect(persona.name).toBeDefined()
      expect(typeof persona.name).toBe('string')
      expect(persona.nameZh).toBeDefined()
      expect(typeof persona.nameZh).toBe('string')
    }
  })

  it('each persona has an icon', () => {
    for (const persona of OFFICE_PERSONAS) {
      expect(persona.icon).toBeDefined()
      expect(typeof persona.icon).toBe('string')
    }
  })

  it('each persona has a greeting', () => {
    for (const persona of OFFICE_PERSONAS) {
      expect(persona.greeting).toBeDefined()
      expect(typeof persona.greeting).toBe('string')
      expect(persona.greeting.length).toBeGreaterThan(0)
    }
  })

  it('linglong persona has a vrModelId', () => {
    const linglong = OFFICE_PERSONAS.find((p) => p.id === 'linglong')
    expect(linglong).toBeDefined()
    expect(linglong!.vrModelId).toBe('default')
  })
})

describe('getPersonaById', () => {
  it('returns the correct persona for valid id', () => {
    const assistant = getPersonaById('assistant')
    expect(assistant.id).toBe('assistant')
    expect(assistant.name).toBe('General Assistant')
  })

  it('returns linglong persona for linglong id', () => {
    const linglong = getPersonaById('linglong')
    expect(linglong.id).toBe('linglong')
    expect(linglong.nameZh).toBe('玲珑')
  })

  it('returns nutritionist persona for nutritionist id', () => {
    const nutritionist = getPersonaById('nutritionist')
    expect(nutritionist.id).toBe('nutritionist')
  })

  it('returns fitness persona for fitness id', () => {
    const fitness = getPersonaById('fitness')
    expect(fitness.id).toBe('fitness')
  })

  it('returns first persona (assistant) as fallback for unknown id', () => {
    const fallback = getPersonaById('unknown-id')
    expect(fallback.id).toBe('assistant')
  })

  it('returns first persona (assistant) as fallback for empty string', () => {
    const fallback = getPersonaById('')
    expect(fallback.id).toBe('assistant')
  })
})
