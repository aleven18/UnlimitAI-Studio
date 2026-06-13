/**
 * Home Assistant REST API Service
 *
 * Provides typed access to the HA REST API for device state queries
 * and service calls (light, switch, climate, etc.).
 */

export interface HAConfig {
  /** e.g. http://homeassistant.local:8123 */
  url: string
  /** Long-Lived Access Token */
  token: string
}

export interface HAEntity {
  entity_id: string
  state: string
  attributes: Record<string, unknown>
  last_changed: string
}

export interface HAServiceCall {
  domain: string
  service: string
  service_data?: Record<string, unknown>
}

class HomeAssistantService {
  private config: HAConfig | null = null

  /** Configure the HA connection. Pass null to disconnect. */
  configure(config: HAConfig | null): void {
    this.config = config
  }

  /** Return true when a valid URL + token are configured. */
  get isConnected(): boolean {
    return !!(this.config?.url && this.config?.token)
  }

  // ─── helpers ──────────────────────────────────────────────

  private ensureConfig(): HAConfig {
    if (!this.config) throw new Error('Home Assistant is not configured')
    return this.config
  }

  private headers(): Record<string, string> {
    return {
      Authorization: `Bearer ${this.config!.token}`,
      'Content-Type': 'application/json'
    }
  }

  private baseUrl(): string {
    return this.config!.url.replace(/\/+$/, '')
  }

  // ─── read ─────────────────────────────────────────────────

  /** Fetch all entity states from HA. */
  async getStates(): Promise<HAEntity[]> {
    this.ensureConfig()
    const res = await fetch(`${this.baseUrl()}/api/states`, {
      headers: this.headers(),
      signal: AbortSignal.timeout(10000)
    })
    if (!res.ok) throw new Error(`HA getStates failed: ${res.status}`)
    return res.json() as Promise<HAEntity[]>
  }

  /** Fetch a single entity by id. */
  async getEntity(entityId: string): Promise<HAEntity> {
    this.ensureConfig()
    const res = await fetch(`${this.baseUrl()}/api/states/${encodeURIComponent(entityId)}`, {
      headers: this.headers(),
      signal: AbortSignal.timeout(10000)
    })
    if (!res.ok) throw new Error(`HA getEntity failed: ${res.status}`)
    return res.json() as Promise<HAEntity>
  }

  // ─── write ────────────────────────────────────────────────

  /** Call an arbitrary HA service. */
  async callService(domain: string, service: string, data?: Record<string, unknown>): Promise<unknown> {
    this.ensureConfig()
    const res = await fetch(`${this.baseUrl()}/api/services/${domain}/${service}`, {
      method: 'POST',
      headers: this.headers(),
      body: JSON.stringify(data ?? {}),
      signal: AbortSignal.timeout(10000)
    })
    if (!res.ok) throw new Error(`HA callService failed: ${res.status}`)
    return res.json()
  }

  /** Toggle a light / switch entity. */
  async toggleEntity(entityId: string): Promise<void> {
    const domain = entityId.split('.')[0]
    await this.callService(domain, 'toggle', { entity_id: entityId })
  }

  /** Turn an entity on. */
  async turnOn(entityId: string): Promise<void> {
    const domain = entityId.split('.')[0]
    await this.callService(domain, 'turn_on', { entity_id: entityId })
  }

  /** Turn an entity off. */
  async turnOff(entityId: string): Promise<void> {
    const domain = entityId.split('.')[0]
    await this.callService(domain, 'turn_off', { entity_id: entityId })
  }

  /** Set light brightness (0–255). */
  async setLightBrightness(entityId: string, brightness: number): Promise<void> {
    await this.callService('light', 'turn_on', {
      entity_id: entityId,
      brightness: Math.max(0, Math.min(255, brightness))
    })
  }

  /** Set climate temperature. */
  async setClimateTemperature(entityId: string, temperature: number): Promise<void> {
    await this.callService('climate', 'set_temperature', {
      entity_id: entityId,
      temperature
    })
  }
}

/** Singleton instance used across the renderer. */
export const homeAssistantService = new HomeAssistantService()
export default homeAssistantService
