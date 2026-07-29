import { PROVIDER_ORIGINS, assertAllowlisted } from './origins'
import { buildTranslatePrompt, parseProviderReply } from './prompt'
import { ProviderError, classifyHttpStatus } from './types'
import type { ProviderResult, TranslateCall, TranslationProvider } from './types'

// OpenAI Chat Completions REST API. The origin is stable; the MODEL id and
// exact request/response fields should be reconfirmed against a live key when
// running AC-002 (translation quality is MANUAL anyway).
const ENDPOINT = `${PROVIDER_ORIGINS.openai}/v1/chat/completions`
const MODEL = 'gpt-4o-mini'

interface OpenAiResponse {
  choices?: { message?: { content?: string } }[]
}

function firstText(payload: unknown): string {
  const content = (payload as OpenAiResponse)?.choices?.[0]?.message?.content
  if (typeof content !== 'string') throw new Error('unexpected OpenAI response shape')
  return content
}

export const openaiProvider: TranslationProvider = {
  id: 'openai',
  async translate(call: TranslateCall, apiKey: string): Promise<ProviderResult> {
    assertAllowlisted(ENDPOINT)

    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: MODEL,
        messages: [{ role: 'user', content: buildTranslatePrompt(call) }],
      }),
    })

    if (!res.ok) {
      throw new ProviderError(classifyHttpStatus(res.status), `OpenAI responded ${res.status}`)
    }

    return parseProviderReply(firstText(await res.json()))
  },
}
