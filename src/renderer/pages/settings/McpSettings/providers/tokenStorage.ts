/**
 * Obfuscated token storage utilities for MCP OAuth tokens.
 *
 * TODO: Replace with Electron safeStorage-based encryption via IPC
 * (ipcRenderer.invoke('safeStorage:encrypt/decrypt')) once the IPC channel
 * is registered in the main process. The current XOR + base64 scheme is a
 * temporary measure — it prevents trivial localStorage inspection but is NOT
 * cryptographically secure.
 */

const OBFUSCATION_KEY = 'UAS_MCP_TOKEN_OBFUSCATION_KEY_2026'

function xorObfuscate(value: string): string {
  let result = ''
  for (let i = 0; i < value.length; i++) {
    result += String.fromCharCode(value.charCodeAt(i) ^ OBFUSCATION_KEY.charCodeAt(i % OBFUSCATION_KEY.length))
  }
  return result
}

function encode(token: string): string {
  return btoa(xorObfuscate(token))
}

function decode(encoded: string): string {
  return xorObfuscate(atob(encoded))
}

export function saveToken(key: string, token: string): void {
  try {
    localStorage.setItem(key, encode(token))
  } catch {
    // Fallback: if encoding fails (e.g. non-latin chars), store as-is with warning
    localStorage.setItem(key, token)
  }
}

export function getToken(key: string): string | null {
  const stored = localStorage.getItem(key)
  if (!stored) return null
  try {
    return decode(stored)
  } catch {
    // Value was stored before obfuscation was introduced — return as-is
    return stored
  }
}

export function removeToken(key: string): void {
  localStorage.removeItem(key)
}
