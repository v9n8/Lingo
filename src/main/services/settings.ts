import type { Result, SettingsData } from '@shared/ipc'
import { hasApiKey, saveApiKey } from '../config/api-key'

export function getSettings(): Result<SettingsData> {
  // Only expose WHETHER a key is set — never the key value (invariant 4).
  return { ok: true, data: { hasApiKey: hasApiKey() } }
}

export function setApiKey(apiKey: string): Result<SettingsData> {
  try {
    saveApiKey(apiKey)
    return { ok: true, data: { hasApiKey: true } }
  } catch {
    return { ok: false, error: { code: 'CONFIG_WRITE_FAILED', message: 'Could not save the API key' } }
  }
}
