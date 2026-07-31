import type { GrammarResult } from '@shared/ipc'
import { PROVIDER_ORIGINS, assertAllowlisted } from './origins'
import {
  buildGrammarPrompt,
  buildImageTranslatePrompt,
  buildTranslatePrompt,
  parseGrammarReply,
  parseImageReply,
  parseProviderReply,
} from './prompt'
import { ProviderError, classifyHttpStatus } from './types'
import type {
  GrammarCall,
  ImageProviderResult,
  ImageTranslateCall,
  ModelInfo,
  ProviderFailureKind,
  ProviderResult,
  TranslateCall,
  TranslationProvider,
} from './types'

// Google Generative Language REST API (v1beta). Verified against a live key.
// The model id lives in the URL path; DEFAULT_MODELS.gemini ('gemini-flash-latest')
// is the fallback when unsynced (kept in @shared/providers, DJ6).
const LIST_ENDPOINT = `${PROVIDER_ORIGINS.gemini}/v1beta/models?pageSize=1000`

function generateEndpoint(model: string): string {
  // The model is validated in main (isModelAllowed) before it reaches here, but
  // encode it anyway so a malformed value can never break out of the URL path
  // (AC-038, invariant 3/7). assertAllowlisted re-checks the origin (invariant 7).
  return `${PROVIDER_ORIGINS.gemini}/v1beta/models/${encodeURIComponent(model)}:generateContent`
}

interface GeminiResponse {
  candidates?: { content?: { parts?: { text?: string }[] } }[]
}

interface GeminiModelList {
  models?: { name?: string; displayName?: string; supportedGenerationMethods?: string[] }[]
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

// DJ3: keep models whose supportedGenerationMethods include generateContent.
// The list `name` is "models/<id>"; the id after the prefix is what generateContent expects.
function toModelInfo(raw: GeminiModelList): ModelInfo[] {
  const models = raw.models
  if (!Array.isArray(models)) return []
  const out: ModelInfo[] = []
  for (const m of models) {
    if (typeof m?.name !== 'string') continue
    if (!m.supportedGenerationMethods?.includes('generateContent')) continue
    const id = m.name.replace(/^models\//, '')
    out.push({ id, displayName: typeof m.displayName === 'string' && m.displayName.length > 0 ? m.displayName : id })
  }
  return out
}

export const geminiProvider: TranslationProvider = {
  id: 'gemini',
  async translate(call: TranslateCall, apiKey: string): Promise<ProviderResult> {
    const endpoint = generateEndpoint(call.model)
    assertAllowlisted(endpoint)

    const res = await fetch(endpoint, {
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

  async listModels(apiKey: string): Promise<ModelInfo[]> {
    assertAllowlisted(LIST_ENDPOINT)

    const res = await fetch(LIST_ENDPOINT, {
      method: 'GET',
      headers: { 'x-goog-api-key': apiKey },
    })

    if (!res.ok) {
      throw new ProviderError(classifyGemini(res.status, await res.text()), `Gemini list-models responded ${res.status}`)
    }

    return toModelInfo((await res.json()) as GeminiModelList)
  },

  async checkGrammar(call: GrammarCall, apiKey: string): Promise<GrammarResult> {
    const endpoint = generateEndpoint(call.model)
    assertAllowlisted(endpoint)

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-goog-api-key': apiKey, // keep the key in a header, never in the URL
      },
      body: JSON.stringify({
        contents: [{ parts: [{ text: buildGrammarPrompt(call) }] }],
      }),
    })

    if (!res.ok) {
      throw new ProviderError(classifyGemini(res.status, await res.text()), `Gemini responded ${res.status}`)
    }

    return parseGrammarReply(firstText(await res.json()))
  },

  async translateImage(call: ImageTranslateCall, apiKey: string): Promise<ImageProviderResult> {
    const endpoint = generateEndpoint(call.model)
    assertAllowlisted(endpoint)

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-goog-api-key': apiKey, // keep the key in a header, never in the URL
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: buildImageTranslatePrompt(call) },
              // Same generateContent endpoint as text; the image rides as an
              // inline_data part — no new host (invariant 7). MIME is main-derived.
              { inline_data: { mime_type: call.mimeType, data: call.imageBase64 } },
            ],
          },
        ],
      }),
    })

    if (!res.ok) {
      throw new ProviderError(classifyGemini(res.status, await res.text()), `Gemini responded ${res.status}`)
    }

    return parseImageReply(firstText(await res.json()))
  },
}
