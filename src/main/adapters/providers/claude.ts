import { PROVIDER_ORIGINS, assertAllowlisted } from './origins'
import { buildTranslatePrompt, parseProviderReply } from './prompt'
import { ProviderError, classifyHttpStatus } from './types'
import type { ProviderResult, TranslateCall, TranslationProvider } from './types'

// Anthropic Messages API. Endpoint/headers/model verified against the current
// claude-api reference (Opus 4.8, anthropic-version 2023-06-01). The Messages
// API returns content as a list of blocks; we read the first text block.
const ENDPOINT = `${PROVIDER_ORIGINS.claude}/v1/messages`
const MODEL = 'claude-opus-4-8'
const ANTHROPIC_VERSION = '2023-06-01'
const MAX_TOKENS = 2048

interface AnthropicResponse {
  content?: { type?: string; text?: string }[]
}

function firstText(payload: unknown): string {
  const blocks = (payload as AnthropicResponse)?.content
  if (!Array.isArray(blocks)) throw new Error('unexpected Anthropic response shape')
  const text = blocks.find((b) => b?.type === 'text')?.text
  if (typeof text !== 'string') throw new Error('Anthropic response missing text block')
  return text
}

export const claudeProvider: TranslationProvider = {
  id: 'claude',
  async translate(call: TranslateCall, apiKey: string): Promise<ProviderResult> {
    assertAllowlisted(ENDPOINT)

    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': ANTHROPIC_VERSION,
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: MAX_TOKENS,
        messages: [{ role: 'user', content: buildTranslatePrompt(call) }],
      }),
    })

    if (!res.ok) {
      throw new ProviderError(classifyHttpStatus(res.status), `Anthropic responded ${res.status}`)
    }

    return parseProviderReply(firstText(await res.json()))
  },
}
