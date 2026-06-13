/**
 * Natural-language (Chinese) → Home Assistant device command parser.
 *
 * Supports keyword-based matching for rooms, devices, and actions.
 */

export interface DeviceCommand {
  domain: string
  service: string
  entity_id: string
  data?: Record<string, unknown>
}

// ─── keyword maps ────────────────────────────────────────────

const ROOM_MAP: Record<string, string> = {
  客厅: 'living_room',
  卧室: 'bedroom',
  厨房: 'kitchen',
  卫生间: 'bathroom',
  书房: 'study',
  阳台: 'balcony'
}

const DEVICE_MAP: Record<string, string> = {
  灯: 'light',
  主灯: 'light',
  吊灯: 'light',
  台灯: 'light',
  射灯: 'light',
  空调: 'climate',
  风扇: 'switch.fan',
  加湿器: 'switch.humidifier',
  电视: 'switch.tv',
  窗帘: 'cover'
}

/** Build entity_id from room + device keywords found in text. */
function buildEntityId(text: string, deviceKey: string): string {
  // Find room
  let roomSlug = ''
  for (const [cn, slug] of Object.entries(ROOM_MAP)) {
    if (text.includes(cn)) {
      roomSlug = slug
      break
    }
  }

  const deviceSlug = DEVICE_MAP[deviceKey]

  // deviceSlug may contain domain prefix already (e.g. "switch.fan")
  if (deviceSlug.includes('.')) {
    const domain = deviceSlug.split('.')[0]
    const name = deviceSlug.split('.')[1]
    if (roomSlug) {
      return `${domain}.${roomSlug}_${name}`
    }
    return `${domain}.${name}`
  }

  // Default pattern: domain.room[_device]
  if (roomSlug) {
    return `${deviceSlug}.${roomSlug}`
  }
  return `${deviceSlug}.all`
}

// ─── action parsing ──────────────────────────────────────────

function parseAction(text: string): { service: string; data?: Record<string, unknown> } | null {
  // Temperature: 调到26度 / 开到26度 / 设置26度
  const tempMatch = text.match(/(?:调到|开到|设置|设为)\s*(\d+)\s*度/)
  if (tempMatch) {
    return { service: 'set_temperature', data: { temperature: Number(tempMatch[1]) } }
  }

  // Brightness: 调到80% / 亮度调到80
  const brightMatch = text.match(/(?:亮度)?(?:调到|设为|设置)\s*(\d+)/)
  if (brightMatch && !text.includes('度')) {
    const pct = Number(brightMatch[1])
    return { service: 'turn_on', data: { brightness: Math.round((pct / 100) * 255) } }
  }

  // Explicit on
  if (/开|打开/.test(text) && !/关/.test(text)) {
    return { service: 'turn_on' }
  }

  // Explicit off
  if (/关|关闭/.test(text)) {
    return { service: 'turn_off' }
  }

  // Brighter
  if (/调亮|亮一?点|更亮/.test(text)) {
    return { service: 'turn_on', data: { brightness: 200 } }
  }

  // Dimmer
  if (/调暗|暗一?点|更暗/.test(text)) {
    return { service: 'turn_on', data: { brightness: 60 } }
  }

  return null
}

// ─── public API ──────────────────────────────────────────────

/**
 * Parse a Chinese natural-language command into a HA service call.
 * Returns null if the text does not match any device command pattern.
 */
export function parseDeviceCommand(text: string): DeviceCommand | null {
  // Must contain at least one device keyword
  let matchedDevice = ''
  for (const deviceCN of Object.keys(DEVICE_MAP)) {
    if (text.includes(deviceCN)) {
      matchedDevice = deviceCN
      break
    }
  }
  if (!matchedDevice) return null

  // Must contain an action
  const action = parseAction(text)
  if (!action) return null

  const entity_id = buildEntityId(text, matchedDevice)
  const domain = entity_id.split('.')[0]

  // Map service name to HA service per domain
  let service = action.service
  if (domain === 'climate' && service === 'set_temperature') {
    service = 'set_temperature'
  }

  return {
    domain,
    service,
    entity_id,
    data: action.data
  }
}

/**
 * Produce a short Chinese confirmation string for the parsed command.
 */
export function describeCommand(cmd: DeviceCommand): string {
  const roomCN = Object.entries(ROOM_MAP).find((r) => cmd.entity_id.includes(r[1]))?.[0] ?? ''
  const deviceCN =
    Object.entries(DEVICE_MAP).find((d) => cmd.entity_id.includes(d[1].split('.').pop() ?? ''))?.[0] ?? '设备'

  const label = roomCN ? `${roomCN}${deviceCN}` : deviceCN

  if (cmd.service === 'turn_on') return `已打开${label}`
  if (cmd.service === 'turn_off') return `已关闭${label}`
  if (cmd.service === 'set_temperature' && cmd.data?.temperature) return `已将${label}设置为 ${cmd.data.temperature}°C`
  if (cmd.service === 'turn_on' && cmd.data?.brightness != null) {
    const pct = Math.round((cmd.data.brightness / 255) * 100)
    return `已将${label}亮度调至 ${pct}%`
  }
  return `已执行${label}操作`
}
