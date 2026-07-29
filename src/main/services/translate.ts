import type { Result, TranslateData, TranslateRequest } from '@shared/ipc'
import { loadApiKey } from '../config/api-key'
import { callTranslateApi } from '../adapters/translate-api'

// Business logic — free of Electron/IPC types so it stays unit-testable.
// Returns the Result envelope; never throws across the IPC boundary.

export async function translate(req: TranslateRequest): Promise<Result<TranslateData>> {
  const apiKey = loadApiKey()
  if (!apiKey) {
    return { ok: false, error: { code: 'MISSING_API_KEY', message: 'No API key configured' } }
  }

  try {
    const translated = await callTranslateApi(req, apiKey)
    return { ok: true, data: { translated, from: req.from, to: req.to } }
  } catch {
    // Don't leak the underlying cause/stack across IPC (coding-guide.md § Errors).
    return { ok: false, error: { code: 'TRANSLATE_FAILED', message: 'Translation failed' } }
  }
}
