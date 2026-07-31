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
  ProviderResult,
  TranslateCall,
  TranslationProvider,
} from './types'

// OpenAI Chat Completions + Models APIs. The origin is stable and allowlisted.
// UNVERIFIED IN THIS ENVIRONMENT (no live key): the list-models path, the
// Bearer auth, the response field names, and the DJ3 filter below are grounded
// on the best current reference, not confirmed against a live key — reconfirm
// when running the MANUAL Claude/OpenAI acceptance (AC-042). Assumptions are
// isolated in these constants so a doc change is a one-line edit.
const CHAT_ENDPOINT = `${PROVIDER_ORIGINS.openai}/v1/chat/completions`
const MODELS_ENDPOINT = `${PROVIDER_ORIGINS.openai}/v1/models`
// DJ3 filter: heuristic id-prefix for text-generation-capable models.
const TEXT_MODEL_PREFIX = 'gpt-'

interface OpenAiResponse {
  choices?: { message?: { content?: string } }[]
}

interface OpenAiModelList {
  data?: { id?: string }[]
}

function firstText(payload: unknown): string {
  const content = (payload as OpenAiResponse)?.choices?.[0]?.message?.content
  if (typeof content !== 'string') throw new Error('unexpected OpenAI response shape')
  return content
}

// DJ3: keep ids matching the text-model prefix. OpenAI's list has no display
// name, so displayName falls back to the id (DJ8).
function toModelInfo(raw: OpenAiModelList): ModelInfo[] {
  const models = raw.data
  if (!Array.isArray(models)) return []
  const out: ModelInfo[] = []
  for (const m of models) {
    if (typeof m?.id !== 'string' || !m.id.startsWith(TEXT_MODEL_PREFIX)) continue
    out.push({ id: m.id, displayName: m.id })
  }
  return out
}

export const openaiProvider: TranslationProvider = {
  id: 'openai',
  async translate(call: TranslateCall, apiKey: string): Promise<ProviderResult> {
    assertAllowlisted(CHAT_ENDPOINT)

    const res = await fetch(CHAT_ENDPOINT, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: call.model,
        messages: [{ role: 'user', content: buildTranslatePrompt(call) }],
      }),
    })

    if (!res.ok) {
      throw new ProviderError(classifyHttpStatus(res.status), `OpenAI responded ${res.status}`)
    }

    return parseProviderReply(firstText(await res.json()))
  },

  async listModels(apiKey: string): Promise<ModelInfo[]> {
    assertAllowlisted(MODELS_ENDPOINT)

    const res = await fetch(MODELS_ENDPOINT, {
      method: 'GET',
      headers: { authorization: `Bearer ${apiKey}` },
    })

    if (!res.ok) {
      throw new ProviderError(classifyHttpStatus(res.status), `OpenAI list-models responded ${res.status}`)
    }

    return toModelInfo((await res.json()) as OpenAiModelList)
  },

  async checkGrammar(call: GrammarCall, apiKey: string): Promise<GrammarResult> {
    assertAllowlisted(CHAT_ENDPOINT)

    const res = await fetch(CHAT_ENDPOINT, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: call.model,
        messages: [{ role: 'user', content: buildGrammarPrompt(call) }],
      }),
    })

    if (!res.ok) {
      throw new ProviderError(classifyHttpStatus(res.status), `OpenAI responded ${res.status}`)
    }

    return parseGrammarReply(firstText(await res.json()))
  },

  async translateImage(call: ImageTranslateCall, apiKey: string): Promise<ImageProviderResult> {
    assertAllowlisted(CHAT_ENDPOINT)

    const res = await fetch(CHAT_ENDPOINT, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: call.model,
        messages: [
          {
            role: 'user',
            // Same /v1/chat/completions endpoint as text; the image rides as an
            // image_url data URL — no new host (invariant 7). MIME is main-derived.
            content: [
              { type: 'text', text: buildImageTranslatePrompt(call) },
              { type: 'image_url', image_url: { url: `data:${call.mimeType};base64,${call.imageBase64}` } },
            ],
          },
        ],
      }),
    })

    if (!res.ok) {
      throw new ProviderError(classifyHttpStatus(res.status), `OpenAI responded ${res.status}`)
    }

    return parseImageReply(firstText(await res.json()))
  },
}
