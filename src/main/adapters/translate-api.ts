import type { TranslateRequest } from '@shared/ipc'

// The ONLY outbound network edge. Requests go exclusively to an allowlisted
// origin (security.md invariant 7 — no SSRF). The target is a compile-time
// constant, never derived from renderer input.
//
// PLACEHOLDER: replace TRANSLATE_ENDPOINT with your real translate provider and
// adjust buildBody/parseResponse to its contract. Keep the origin in ALLOWED_ORIGINS.
const TRANSLATE_ENDPOINT = 'https://api.example-translate.com/v1/translate'
const ALLOWED_ORIGINS = new Set(['https://api.example-translate.com'])

function assertAllowlisted(url: string): void {
  const origin = new URL(url).origin
  if (!ALLOWED_ORIGINS.has(origin)) {
    throw new Error(`blocked non-allowlisted translate origin: ${origin}`)
  }
}

/**
 * Call the external translate API with the main-held key. Throws on any failure;
 * the service maps that to a TRANSLATE_FAILED envelope (no raw error crosses IPC).
 */
export async function callTranslateApi(req: TranslateRequest, apiKey: string): Promise<string> {
  assertAllowlisted(TRANSLATE_ENDPOINT)

  const res = await fetch(TRANSLATE_ENDPOINT, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({ q: req.text, source: req.from, target: req.to }),
  })

  if (!res.ok) throw new Error(`translate API responded ${res.status}`)

  const payload: unknown = await res.json()
  const translated = (payload as { translatedText?: unknown })?.translatedText
  if (typeof translated !== 'string') throw new Error('unexpected translate API response shape')
  return translated
}
