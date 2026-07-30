import type { DocumentTranslateData, DocumentTranslateRequest, ErrorCode, Result } from '@shared/ipc'
import type { ContextId, Provider } from '@shared/providers'
import { GLOSSARY_BY_CONTEXT } from '@shared/glossary'
import type { TranslateCall, TranslationProvider } from '../adapters/providers'
import { providerRegistry } from '../adapters/providers'
import * as keyStore from '../config/key-store'
import { getUserGlossary } from '../config/glossary-store'
import { rotateOverKeys } from './rotation'
import type { RotationKeyStore } from './rotation'
import { chunkDocument, rejoinDocument } from './chunk-document'
import { DocumentSourceError, readSource } from './document-source'
import type { DocumentContent } from './document-source'

// Orchestration for the document flow (consent gate -> read -> chunk -> glossary
// -> per-chunk rotation translate -> rejoin -> error map). Free of Electron/IPC
// types and injectable (mirrors runTranslation) so it's unit-testable with a fake
// provider/store/reader. The API key is read inside rotateOverKeys and passed to
// the adapter; it never enters the Result envelope (invariant 4, AC-075).

export interface DocumentStorePort extends RotationKeyStore {
  isModelAllowed(provider: Provider, model: string): boolean
  getConsent(): boolean
  getUserGlossary(): string[]
}

export interface SourceReader {
  read(token: string): DocumentContent
}

/** Union of context-derived + persisted user terms, trimmed and deduped. */
export function assembleProtectedTerms(context: ContextId, userTerms: readonly string[]): string[] {
  const merged = [...(GLOSSARY_BY_CONTEXT[context] ?? []), ...userTerms]
  return [...new Set(merged.map((t) => t.trim()).filter((t) => t.length > 0))]
}

function fail(code: ErrorCode, message: string): Result<DocumentTranslateData> {
  return { ok: false, error: { code, message } }
}

function mapSourceError(err: DocumentSourceError): Result<DocumentTranslateData> {
  switch (err.code) {
    case 'INVALID_TOKEN':
      return fail('INVALID_INPUT', 'Unknown document reference')
    case 'UNSUPPORTED_FORMAT':
      return fail('UNSUPPORTED_FORMAT', 'This document format is not supported yet')
    case 'TOO_LARGE':
    case 'READ_FAILED':
      return fail('DOC_READ_FAILED', 'Could not read the document')
  }
}

export async function runDocumentTranslation(
  req: DocumentTranslateRequest,
  provider: TranslationProvider,
  store: DocumentStorePort,
  reader: SourceReader,
): Promise<Result<DocumentTranslateData>> {
  // Consent gate BEFORE any read or network so no content leaves the machine
  // without an explicit opt-in (FR-C5, AC-070).
  if (!store.getConsent()) {
    return fail('CLOUD_CONSENT_REQUIRED', 'Cloud translation consent is required')
  }

  // Trust-boundary model gate, exactly like runTranslation (AC-038 parity).
  if (!store.isModelAllowed(req.provider, req.model)) {
    return fail('INVALID_INPUT', 'Unknown model for this provider')
  }

  let source: DocumentContent
  try {
    source = reader.read(req.token)
  } catch (err) {
    if (err instanceof DocumentSourceError) return mapSourceError(err)
    return fail('DOC_READ_FAILED', 'Could not read the document')
  }

  const chunks = chunkDocument(source.text)
  const protectedTerms = assembleProtectedTerms(req.context, store.getUserGlossary())

  const translatedParts: string[] = []
  let detectedLanguage: string | null = null

  // Sequential so key-rotation state stays consistent across the document (OQ-C1).
  for (const chunk of chunks) {
    const call: TranslateCall = {
      text: chunk,
      from: req.from,
      to: req.to,
      context: req.context,
      tone: req.tone,
      model: req.model,
      protectedTerms,
    }
    const outcome = await rotateOverKeys(req.provider, store, (key) => provider.translate(call, key))
    switch (outcome.kind) {
      case 'success':
        translatedParts.push(outcome.value.translated)
        detectedLanguage ??= outcome.value.detectedLanguage
        break
      case 'missing':
        return fail('MISSING_API_KEY', 'No API key configured')
      case 'exhausted':
        return fail('ALL_KEYS_EXHAUSTED', 'All API keys were invalid and removed')
      case 'unavailable':
        return fail('PROVIDER_UNAVAILABLE', 'Provider is temporarily unavailable')
      case 'error':
        return fail('DOC_TRANSLATE_FAILED', 'Document translation failed')
    }
  }

  return {
    ok: true,
    data: { translated: rejoinDocument(translatedParts, source.text), chunkCount: chunks.length, detectedLanguage },
  }
}

/** Production entry — wires the real provider registry, key store, glossary and reader. */
export function translateDocument(req: DocumentTranslateRequest): Promise<Result<DocumentTranslateData>> {
  const store: DocumentStorePort = {
    getKeys: keyStore.getKeys,
    removeKeyAt: keyStore.removeKeyAt,
    isModelAllowed: keyStore.isModelAllowed,
    getConsent: keyStore.getConsent,
    getUserGlossary,
  }
  return runDocumentTranslation(req, providerRegistry[req.provider], store, { read: readSource })
}
