import type { Result, SettingsData } from '@shared/ipc'
import type { Provider } from '@shared/providers'
import * as keyStore from '../config/key-store'

// Business logic — assembles renderer-facing metadata and mutates the key store.
// The raw key never appears here; getMetadata returns counts/labels only
// (invariant 4, AC-005/010). Free of Electron/IPC types.

export function getSettings(): Result<SettingsData> {
  return { ok: true, data: keyStore.getMetadata() }
}

function persist(mutate: () => void): Result<SettingsData> {
  try {
    mutate()
    return { ok: true, data: keyStore.getMetadata() }
  } catch {
    // Don't leak the fs error/path across IPC (coding-guide.md § Errors).
    return { ok: false, error: { code: 'CONFIG_WRITE_FAILED', message: 'Could not save settings' } }
  }
}

export function addKey(provider: Provider, key: string): Result<SettingsData> {
  return persist(() => keyStore.addKey(provider, key))
}

export function removeKey(provider: Provider, index: number): Result<SettingsData> {
  return persist(() => keyStore.removeKeyAt(provider, index))
}

export function setActiveProvider(provider: Provider): Result<SettingsData> {
  return persist(() => keyStore.setActiveProvider(provider))
}
