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

// Anthropic Messages + Models APIs. Endpoints/headers grounded on the current
// Anthropic reference: Messages POST /v1/messages, Models GET /v1/models, both
// authenticated with x-api-key + anthropic-version. The list response is
// { data: [{ id, display_name }], ... }. The model is user-chosen (call.model),
// validated in main; DEFAULT_MODELS.claude is the unsynced fallback (@shared, DJ6).
const MESSAGES_ENDPOINT = `${PROVIDER_ORIGINS.claude}/v1/messages`
const MODELS_ENDPOINT = `${PROVIDER_ORIGINS.claude}/v1/models?limit=1000`
const ANTHROPIC_VERSION = '2023-06-01'
const MAX_TOKENS = 2048

interface AnthropicResponse {
  content?: { type?: string; text?: string }[]
}

interface AnthropicModelList {
  data?: { id?: string; display_name?: string }[]
}

function firstText(payload: unknown): string {
  const blocks = (payload as AnthropicResponse)?.content
  if (!Array.isArray(blocks)) throw new Error('unexpected Anthropic response shape')
  const text = blocks.find((b) => b?.type === 'text')?.text
  if (typeof text !== 'string') throw new Error('Anthropic response missing text block')
  return text
}

// DJ3: every model the Models API returns is treated as chat-capable.
function toModelInfo(raw: AnthropicModelList): ModelInfo[] {
  const models = raw.data
  if (!Array.isArray(models)) return []
  const out: ModelInfo[] = []
  for (const m of models) {
    if (typeof m?.id !== 'string') continue
    out.push({
      id: m.id,
      displayName: typeof m.display_name === 'string' && m.display_name.length > 0 ? m.display_name : m.id,
    })
  }
  return out
}

export const claudeProvider: TranslationProvider = {
  id: 'claude',
  async translate(call: TranslateCall, apiKey: string): Promise<ProviderResult> {
    assertAllowlisted(MESSAGES_ENDPOINT)

    const res = await fetch(MESSAGES_ENDPOINT, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': ANTHROPIC_VERSION,
      },
      body: JSON.stringify({
        model: call.model,
        max_tokens: MAX_TOKENS,
        messages: [{ role: 'user', content: buildTranslatePrompt(call) }],
      }),
    })

    if (!res.ok) {
      throw new ProviderError(classifyHttpStatus(res.status), `Anthropic responded ${res.status}`)
    }

    return parseProviderReply(firstText(await res.json()))
  },

  async listModels(apiKey: string): Promise<ModelInfo[]> {
    assertAllowlisted(MODELS_ENDPOINT)

    const res = await fetch(MODELS_ENDPOINT, {
      method: 'GET',
      headers: {
        'x-api-key': apiKey,
        'anthropic-version': ANTHROPIC_VERSION,
      },
    })

    if (!res.ok) {
      throw new ProviderError(classifyHttpStatus(res.status), `Anthropic list-models responded ${res.status}`)
    }

    return toModelInfo((await res.json()) as AnthropicModelList)
  },

  async checkGrammar(call: GrammarCall, apiKey: string): Promise<GrammarResult> {
    assertAllowlisted(MESSAGES_ENDPOINT)

    const res = await fetch(MESSAGES_ENDPOINT, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': ANTHROPIC_VERSION,
      },
      body: JSON.stringify({
        model: call.model,
        max_tokens: MAX_TOKENS,
        messages: [{ role: 'user', content: buildGrammarPrompt(call) }],
      }),
    })

    if (!res.ok) {
      throw new ProviderError(classifyHttpStatus(res.status), `Anthropic responded ${res.status}`)
    }

    return parseGrammarReply(firstText(await res.json()))
  },

  async translateImage(call: ImageTranslateCall, apiKey: string): Promise<ImageProviderResult> {
    assertAllowlisted(MESSAGES_ENDPOINT)

    const res = await fetch(MESSAGES_ENDPOINT, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': ANTHROPIC_VERSION,
      },
      body: JSON.stringify({
        model: call.model,
        max_tokens: MAX_TOKENS,
        messages: [
          {
            role: 'user',
            // Same /v1/messages endpoint as text; the image rides as a base64
            // image block — no new host (invariant 7). MIME is main-derived.
            content: [
              { type: 'text', text: buildImageTranslatePrompt(call) },
              { type: 'image', source: { type: 'base64', media_type: call.mimeType, data: call.imageBase64 } },
            ],
          },
        ],
      }),
    })

    if (!res.ok) {
      throw new ProviderError(classifyHttpStatus(res.status), `Anthropic responded ${res.status}`)
    }

    return parseImageReply(firstText(await res.json()))
  },
}
