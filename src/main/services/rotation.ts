import type { Provider } from '@shared/providers'
import { ProviderError } from '../adapters/providers'

// D4 key rotation extracted so translate and model-sync share the exact same
// auto-remove behavior (DJ5). Free of Electron/IPC types — unit-testable with a
// fake store. Permanent failures (401/403/permanent quota) remove the key;
// temporary ones (429/5xx/ambiguous) keep it and advance.

export interface RotationKeyStore {
  getKeys(provider: Provider): string[]
  removeKeyAt(provider: Provider, index: number): void
}

export type RotationOutcome<T> =
  | { kind: 'success'; value: T }
  | { kind: 'missing' } // no keys configured at the start (AC-032/AC-009 MISSING_API_KEY)
  | { kind: 'exhausted' } // every key removed as permanently invalid (AC-009)
  | { kind: 'unavailable' } // keys remain, all temp-failed (AC-008)
  | { kind: 'error' } // unexpected non-ProviderError throw

export async function rotateOverKeys<T>(
  provider: Provider,
  store: RotationKeyStore,
  attempt: (key: string) => Promise<T>,
): Promise<RotationOutcome<T>> {
  if (store.getKeys(provider).length === 0) return { kind: 'missing' }

  let index = 0
  // The array shrinks on a permanent removal, so re-read length each pass.
  while (index < store.getKeys(provider).length) {
    const key = store.getKeys(provider)[index]
    try {
      return { kind: 'success', value: await attempt(key) } // AC-006: key[0] tried first
    } catch (err) {
      if (err instanceof ProviderError && err.kind === 'permanent') {
        store.removeKeyAt(provider, index) // AC-007: dead key removed; next key now sits at `index`
      } else if (err instanceof ProviderError) {
        index += 1 // AC-008: temporary failure — keep the key, try the next one
      } else {
        return { kind: 'error' }
      }
    }
  }

  return store.getKeys(provider).length === 0 ? { kind: 'exhausted' } : { kind: 'unavailable' }
}
