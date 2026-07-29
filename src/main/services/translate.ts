import type { Result, TranslateData, TranslateRequest } from '@shared/ipc'
import type { Provider } from '@shared/providers'
import { ProviderError } from '../adapters/providers'
import type { TranslationProvider } from '../adapters/providers'
import { providerRegistry } from '../adapters/providers'
import * as keyStore from '../config/key-store'

// Business logic — key rotation + auto-remove (D4). Free of Electron/IPC types
// and injectable, so it's unit-testable with a fake provider + key store
// (AC-006/007/008/009). The raw key is read from the store and passed straight
// to the adapter; it never appears in the Result envelope (invariant 4).

export interface KeyStorePort {
  getKeys(provider: Provider): string[]
  removeKeyAt(provider: Provider, index: number): void
}

export async function runTranslation(
  req: TranslateRequest,
  provider: TranslationProvider,
  store: KeyStorePort,
): Promise<Result<TranslateData>> {
  if (store.getKeys(provider.id).length === 0) {
    return { ok: false, error: { code: 'MISSING_API_KEY', message: 'No API key configured' } }
  }

  const call = { text: req.text, from: req.from, to: req.to, context: req.context, tone: req.tone }

  let index = 0
  // The array shrinks on a permanent removal, so re-read length each pass.
  while (index < store.getKeys(provider.id).length) {
    const key = store.getKeys(provider.id)[index]
    try {
      const result = await provider.translate(call, key) // AC-006: key[0] tried first
      return { ok: true, data: { ...result, from: req.from, to: req.to } }
    } catch (err) {
      if (err instanceof ProviderError && err.kind === 'permanent') {
        store.removeKeyAt(provider.id, index) // AC-007: dead key removed; next key now sits at `index`
      } else if (err instanceof ProviderError) {
        index += 1 // AC-008: temporary failure — keep the key, try the next one
      } else {
        return { ok: false, error: { code: 'TRANSLATE_FAILED', message: 'Translation failed' } }
      }
    }
  }

  if (store.getKeys(provider.id).length === 0) {
    return { ok: false, error: { code: 'ALL_KEYS_EXHAUSTED', message: 'All API keys were invalid and removed' } }
  }
  return { ok: false, error: { code: 'PROVIDER_UNAVAILABLE', message: 'Provider is temporarily unavailable' } }
}

export function translate(req: TranslateRequest): Promise<Result<TranslateData>> {
  const active = keyStore.getActiveProvider()
  return runTranslation(req, providerRegistry[active], keyStore)
}
