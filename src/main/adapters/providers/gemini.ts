import { PROVIDER_ORIGINS, assertAllowlisted } from './origins'
import { buildTranslatePrompt, parseProviderReply } from './prompt'
import { ProviderError, classifyHttpStatus } from './types'
import type { ProviderFailureKind, ProviderResult, TranslateCall, TranslationProvider } from './types'

// Google Generative Language REST API (v1beta generateContent). The origin is
// stable; the MODEL id and exact request/response fields should be reconfirmed
// against a live key when running AC-002 (translation quality is MANUAL anyway).
const MODEL = 'gemini-2.0-flash'
const ENDPOINT = `${PROVIDER_ORIGINS.gemini}/v1beta/models/${MODEL}:generateContent`

interface GeminiResponse {
  candidates?: { content?: { parts?: { text?: string }[] } }[]
}

function firstText(payload: unknown): string {
  const parts = (payload as GeminiResponse)?.candidates?.[0]?.content?.parts
  if (!Array.isArray(parts)) throw new Error('unexpected Gemini response shape')
  const text = parts.map((p) => p?.text).find((t) => typeof t === 'string')
  if (typeof text !== 'string') throw new Error('Gemini response missing text part')
  return text
}

// Gemini reports an invalid key as HTTP 400 with reason API_KEY_INVALID rather
// than a 401/403; treat that specific body as a permanently dead key (D4).
function classifyGemini(status: number, body: string): ProviderFailureKind {
  if (status === 400 && /API_KEY_INVALID/i.test(body)) return 'permanent'
  return classifyHttpStatus(status)
}

export const geminiProvider: TranslationProvider = {
  id: 'gemini',
  async translate(call: TranslateCall, apiKey: string): Promise<ProviderResult> {
    assertAllowlisted(ENDPOINT)

    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-goog-api-key': apiKey, // keep the key in a header, never in the URL
      },
      body: JSON.stringify({
        contents: [{ parts: [{ text: buildTranslatePrompt(call) }] }],
      }),
    })

    if (!res.ok) {
      throw new ProviderError(classifyGemini(res.status, await res.text()), `Gemini responded ${res.status}`)
    }

    return parseProviderReply(firstText(await res.json()))
  },
}
