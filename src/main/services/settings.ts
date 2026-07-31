import type { Result, SettingsData } from '@shared/ipc'
import type { ContextId, Provider, ToneId } from '@shared/providers'
import { providerRegistry } from '../adapters/providers'
import * as keyStore from '../config/key-store'
import { rotateOverKeys } from './rotation'

// Business logic — assembles renderer-facing metadata and mutates the key store.
// The raw key never appears here; getMetadata returns counts/labels + model
// metadata only (invariant 4, AC-005/010/040). Free of Electron/IPC types.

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

function invalidInput(message: string): Result<SettingsData> {
  return { ok: false, error: { code: 'INVALID_INPUT', message } }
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

/**
 * Sync a provider's models via its list-models endpoint (FR-J1/J10). Reuses the
 * D4 rotation (DJ5) so a 401/403 key is auto-removed exactly like translate.
 * Zero keys → MISSING_API_KEY without any network call (AC-032); any list
 * failure → MODEL_SYNC_FAILED with a generic message, no stack/path/secret
 * (AC-041). On success the fetched set is merged + persisted, then the full
 * SettingsData is returned (Q2 = A).
 */
export async function syncModels(provider: Provider): Promise<Result<SettingsData>> {
  if (keyStore.getKeys(provider).length === 0) {
    return { ok: false, error: { code: 'MISSING_API_KEY', message: 'Add a key for this provider first' } }
  }

  const outcome = await rotateOverKeys(provider, keyStore, (key) => providerRegistry[provider].listModels(key))
  if (outcome.kind !== 'success') {
    return { ok: false, error: { code: 'MODEL_SYNC_FAILED', message: 'Could not sync models' } }
  }

  return persist(() => keyStore.setModels(provider, outcome.value))
}

export function setModelEnabled(provider: Provider, modelId: string, enabled: boolean): Result<SettingsData> {
  // Membership needs config, so it's validated here (invariant 3, AC-033).
  if (!keyStore.getModels(provider).some((m) => m.id === modelId)) {
    return invalidInput('Unknown model for this provider')
  }
  return persist(() => keyStore.setModelEnabled(provider, modelId, enabled))
}

export function deleteModel(provider: Provider, modelId: string): Result<SettingsData> {
  // Membership needs config, so it's validated here (invariant 3), mirroring
  // setModelEnabled. removeModel clears the default and tombstones the id.
  if (!keyStore.getModels(provider).some((m) => m.id === modelId)) {
    return invalidInput('Unknown model for this provider')
  }
  return persist(() => keyStore.removeModel(provider, modelId))
}

export function setDefaultModel(provider: Provider, modelId: string): Result<SettingsData> {
  // Default must be an enabled model of this provider (FR-J3, AC-034/AC-038).
  if (!keyStore.getModels(provider).some((m) => m.id === modelId && m.enabled)) {
    return invalidInput('Default model must be an enabled model of this provider')
  }
  return persist(() => keyStore.setDefaultModel(provider, modelId))
}

export function setDefaults(context: ContextId, tone: ToneId): Result<SettingsData> {
  return persist(() => keyStore.setDefaults(context, tone))
}

/** Persist the one-time cloud-data consent flag (D8, AC-071). Non-secret setting. */
export function setConsent(consent: boolean): Result<SettingsData> {
  return persist(() => keyStore.setConsent(consent))
}

/** Persist the selection shortcut (H3, AC-086). The accelerator is validated and
 *  registered by the caller (ipc/settings → shortcut) before this persists it. */
export function setSelectionShortcut(accel: string): Result<SettingsData> {
  return persist(() => keyStore.setSelectionShortcut(accel))
}

/** Persist the quick-translate language pair (H3). Codes validated by the caller. */
export function setSelectionLangs(from: string, to: string): Result<SettingsData> {
  return persist(() => keyStore.setSelectionLangs(from, to))
}
