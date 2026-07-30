import type { Result, TranslateData, TranslateRequest } from '@shared/ipc'
import type { Provider } from '@shared/providers'
import type { TranslationProvider } from '../adapters/providers'
import { providerRegistry } from '../adapters/providers'
import * as keyStore from '../config/key-store'
import { rotateOverKeys } from './rotation'
import type { RotationKeyStore } from './rotation'

// Business logic — model validation + key rotation. Free of Electron/IPC types
// and injectable, so it's unit-testable with a fake provider + key store. The
// raw key is read from the store and passed straight to the adapter; it never
// appears in the Result envelope (invariant 4).

export interface KeyStorePort extends RotationKeyStore {
  isModelAllowed(provider: Provider, model: string): boolean
}

export async function runTranslation(
  req: TranslateRequest,
  provider: TranslationProvider,
  store: KeyStorePort,
): Promise<Result<TranslateData>> {
  // Trust-boundary gate: reject a forged/`../`-bearing model BEFORE any adapter,
  // URL, or prompt work — the model would otherwise reach the Gemini URL path
  // (AC-038). Membership needs config, so it lives here, not in the IPC guard.
  if (!store.isModelAllowed(req.provider, req.model)) {
    return { ok: false, error: { code: 'INVALID_INPUT', message: 'Unknown model for this provider' } }
  }

  const call = { text: req.text, from: req.from, to: req.to, context: req.context, tone: req.tone, model: req.model }
  const outcome = await rotateOverKeys(req.provider, store, (key) => provider.translate(call, key))

  switch (outcome.kind) {
    case 'success':
      return { ok: true, data: { ...outcome.value, from: req.from, to: req.to } }
    case 'missing':
      return { ok: false, error: { code: 'MISSING_API_KEY', message: 'No API key configured' } }
    case 'exhausted':
      return { ok: false, error: { code: 'ALL_KEYS_EXHAUSTED', message: 'All API keys were invalid and removed' } }
    case 'unavailable':
      return { ok: false, error: { code: 'PROVIDER_UNAVAILABLE', message: 'Provider is temporarily unavailable' } }
    case 'error':
      return { ok: false, error: { code: 'TRANSLATE_FAILED', message: 'Translation failed' } }
  }
}

export function translate(req: TranslateRequest): Promise<Result<TranslateData>> {
  // DJ7: use the provider the request carries, not the persisted active one.
  return runTranslation(req, providerRegistry[req.provider], keyStore)
}
