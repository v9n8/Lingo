import { MAX_IMAGE_BYTES, SUPPORTED_IMAGE_EXTS } from '@shared/ipc'
import type { ErrorCode, ImageTranslateData, ImageTranslateRequest, Result } from '@shared/ipc'
import type { Provider } from '@shared/providers'
import type { ImageTranslateCall, TranslationProvider } from '../adapters/providers'
import { providerRegistry } from '../adapters/providers'
import * as keyStore from '../config/key-store'
import { rotateOverKeys } from './rotation'
import type { RotationKeyStore } from './rotation'
import { detectImageFormat, mimeForFormat } from './detect-image-format'

// Orchestration for the image flow (consent gate -> size guard -> authoritative
// format sniff -> model gate -> rotation translate -> error map). Free of
// Electron/IPC types and injectable (mirrors runTranslation/runDocumentTranslation)
// so it's unit-testable with a fake provider/store. The API key is read inside
// rotateOverKeys and passed to the adapter; it never enters the Result envelope
// (invariant 4, NFR-B2). Main never writes the image to disk (invariant 5).

export interface ImageStorePort extends RotationKeyStore {
  isModelAllowed(provider: Provider, model: string): boolean
  getConsent(): boolean
}

function fail(code: ErrorCode, message: string): Result<ImageTranslateData> {
  return { ok: false, error: { code, message } }
}

export async function runImageTranslation(
  req: ImageTranslateRequest,
  provider: TranslationProvider,
  store: ImageStorePort,
): Promise<Result<ImageTranslateData>> {
  // Consent gate BEFORE any network so no image leaves the machine without an
  // explicit opt-in (FR-B7, AC-083).
  if (!store.getConsent()) {
    return fail('CLOUD_CONSENT_REQUIRED', 'Cloud translation consent is required')
  }

  // DoS guard: reject empty/oversized bytes before any decode or egress (AC-082,
  // NFR-B6). The IPC guard checks this too; re-check here for direct-call safety.
  if (req.bytes.length === 0 || req.bytes.length > MAX_IMAGE_BYTES) {
    return fail('INVALID_INPUT', 'Image is empty or exceeds the size limit')
  }

  // Format gate (AC-081): reject an ext outside the allowlist AND re-derive the
  // real format from magic bytes — the renderer-supplied ext/MIME is untrusted,
  // so a forged .png that is actually a .gif is rejected here (invariant 3). The
  // outbound MIME comes from the sniff, never from the renderer.
  const extAllowed = (SUPPORTED_IMAGE_EXTS as readonly string[]).includes(req.ext.toLowerCase())
  const format = detectImageFormat(req.bytes)
  if (!extAllowed || format === null) {
    return fail('UNSUPPORTED_IMAGE_FORMAT', 'This image format is not supported')
  }

  // Trust-boundary model gate, exactly like runTranslation (AC-038 parity).
  if (!store.isModelAllowed(req.provider, req.model)) {
    return fail('INVALID_INPUT', 'Unknown model for this provider')
  }

  const call: ImageTranslateCall = {
    // Base64 only at the boundary — the smaller raw Uint8Array crossed IPC (OQ-B2).
    imageBase64: Buffer.from(req.bytes).toString('base64'),
    mimeType: mimeForFormat(format),
    from: req.from,
    to: req.to,
    context: req.context,
    tone: req.tone,
    model: req.model,
  }

  const outcome = await rotateOverKeys(req.provider, store, (key) => provider.translateImage(call, key))
  switch (outcome.kind) {
    case 'success':
      return { ok: true, data: { regions: outcome.value.regions, detectedLanguage: outcome.value.detectedLanguage } }
    case 'missing':
      return fail('MISSING_API_KEY', 'No API key configured')
    case 'exhausted':
      return fail('ALL_KEYS_EXHAUSTED', 'All API keys were invalid and removed')
    case 'unavailable':
      return fail('PROVIDER_UNAVAILABLE', 'Provider is temporarily unavailable')
    case 'error':
      return fail('IMAGE_TRANSLATE_FAILED', 'Image translation failed')
  }
}

/** Production entry — wires the real provider registry and key store. */
export function translateImage(req: ImageTranslateRequest): Promise<Result<ImageTranslateData>> {
  const store: ImageStorePort = {
    getKeys: keyStore.getKeys,
    removeKeyAt: keyStore.removeKeyAt,
    isModelAllowed: keyStore.isModelAllowed,
    getConsent: keyStore.getConsent,
  }
  return runImageTranslation(req, providerRegistry[req.provider], store)
}
