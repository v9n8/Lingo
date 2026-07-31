import type { GrammarResult, ImageTextRegion } from '@shared/ipc'
import type { ContextId, Provider, ToneId } from '@shared/providers'

export interface TranslateCall {
  text: string
  from: string // 'auto' or a LANGUAGES code
  to: string
  context: ContextId
  tone: ToneId
  model: string // user-chosen model, validated in main before it reaches here (AC-038)
  // Terms the provider must keep verbatim (glossary, FR-C3/AC-068). Assembled in
  // main from context constants + persisted user terms — never renderer-supplied.
  protectedTerms?: readonly string[]
}

export interface ProviderResult {
  translated: string
  detectedLanguage: string | null
}

export interface GrammarCall {
  text: string
  context: ContextId
  tone: ToneId
  model: string // user-chosen model, validated in main before it reaches here (AC-052)
}

export interface ImageTranslateCall {
  imageBase64: string // base64 of the raw bytes — encoded once at the adapter boundary (OQ-B2)
  mimeType: string // true MIME derived from magic bytes in main, never renderer-claimed
  from: string // 'auto' or a LANGUAGES code
  to: string
  context: ContextId
  tone: ToneId
  model: string // user-chosen multimodal model, validated in main before it reaches here (AC-038)
}

export interface ImageProviderResult {
  regions: ImageTextRegion[]
  detectedLanguage: string | null
}

/** Renderer-safe model metadata from a provider's list-models endpoint (DJ8). */
export interface ModelInfo {
  id: string
  displayName: string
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
  // Lists text-capable models, filtered per DJ3. Throws ProviderError on failure
  // so sync reuses the same D4 rotation/auto-remove as translate (DJ5).
  listModels(apiKey: string): Promise<ModelInfo[]>
  // Checks grammar of call.text under the selected context+tone. Throws
  // ProviderError on failure so grammar reuses the same D4 rotation (FR-I8).
  checkGrammar(call: GrammarCall, apiKey: string): Promise<GrammarResult>
  // OCR + translate one image in a single multimodal call, returning positioned
  // text regions (best-effort bbox). Rides the same endpoint/host as translate —
  // no new origin (invariant 7). Throws ProviderError so it reuses D4 rotation.
  translateImage(call: ImageTranslateCall, apiKey: string): Promise<ImageProviderResult>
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
