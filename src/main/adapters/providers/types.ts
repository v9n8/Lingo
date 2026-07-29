import type { ContextId, Provider, ToneId } from '@shared/providers'

export interface TranslateCall {
  text: string
  from: string // 'auto' or a LANGUAGES code
  to: string
  context: ContextId
  tone: ToneId
}

export interface ProviderResult {
  translated: string
  detectedLanguage: string | null
}

/**
 * Whether a failed key is dead for good (remove it, D4) or just temporarily
 * unavailable (keep it). Each adapter classifies its own responses.
 */
export type ProviderFailureKind = 'permanent' | 'temporary'

export class ProviderError extends Error {
  constructor(
    public readonly kind: ProviderFailureKind,
    message: string,
  ) {
    super(message)
    this.name = 'ProviderError'
  }
}

export interface TranslationProvider {
  readonly id: Provider
  translate(call: TranslateCall, apiKey: string): Promise<ProviderResult>
}

/**
 * Map an HTTP status to a failure kind per D4 (Q4): only 401/403 are treated as
 * permanent (dead key → remove). 429 (rate limit) and 5xx are temporary (keep);
 * anything ambiguous defaults to temporary — never delete a key on doubt.
 * Adapters may still upgrade to 'permanent' from a provider-specific body signal.
 */
export function classifyHttpStatus(status: number): ProviderFailureKind {
  return status === 401 || status === 403 ? 'permanent' : 'temporary'
}
