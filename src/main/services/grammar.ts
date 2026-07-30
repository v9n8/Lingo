import type { GrammarRequest, GrammarResult, Result } from '@shared/ipc'
import type { TranslationProvider } from '../adapters/providers'
import { providerRegistry } from '../adapters/providers'
import * as keyStore from '../config/key-store'
import { rotateOverKeys } from './rotation'
import type { KeyStorePort } from './translate'

// Business logic — model validation + key rotation, mirroring runTranslation
// (D1). Free of Electron/IPC types and injectable, so it's unit-testable with a
// fake provider + key store. The raw key never appears in the Result envelope
// (invariant 4).

export async function runGrammarCheck(
  req: GrammarRequest,
  provider: TranslationProvider,
  store: KeyStorePort,
): Promise<Result<GrammarResult>> {
  // Trust-boundary gate: reject a forged/`../`-bearing model BEFORE any adapter,
  // URL, or prompt work (AC-052, consistent with AC-038).
  if (!store.isModelAllowed(req.provider, req.model)) {
    return { ok: false, error: { code: 'INVALID_INPUT', message: 'Unknown model for this provider' } }
  }

  const call = { text: req.text, context: req.context, tone: req.tone, model: req.model }
  const outcome = await rotateOverKeys(req.provider, store, (key) => provider.checkGrammar(call, key))

  switch (outcome.kind) {
    case 'success':
      return { ok: true, data: outcome.value }
    case 'missing':
      return { ok: false, error: { code: 'MISSING_API_KEY', message: 'No API key configured' } }
    case 'exhausted':
      return { ok: false, error: { code: 'ALL_KEYS_EXHAUSTED', message: 'All API keys were invalid and removed' } }
    case 'unavailable':
      return { ok: false, error: { code: 'PROVIDER_UNAVAILABLE', message: 'Provider is temporarily unavailable' } }
    case 'error':
      return { ok: false, error: { code: 'GRAMMAR_CHECK_FAILED', message: 'Grammar check failed' } }
  }
}

export function checkGrammar(req: GrammarRequest): Promise<Result<GrammarResult>> {
  return runGrammarCheck(req, providerRegistry[req.provider], keyStore)
}
