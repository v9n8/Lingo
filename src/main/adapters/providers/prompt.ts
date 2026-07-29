import { CONTEXTS, TONES } from '@shared/providers'
import type { ProviderResult, TranslateCall } from './types'

function contextLabel(id: TranslateCall['context']): string {
  return CONTEXTS.find((c) => c.id === id)?.label ?? id
}

function toneLabel(id: TranslateCall['tone']): string {
  return TONES.find((t) => t.id === id)?.label ?? id
}

/**
 * Build the instruction shared by all providers. It embeds context + tone + the
 * language pair and asks for a strict JSON reply so the adapter can parse it
 * with JSON.parse (no eval, invariant 8). The extension seam for D3 (media) is
 * to add image/audio to the call and enrich this prompt.
 */
export function buildTranslatePrompt(call: TranslateCall): string {
  const source = call.from === 'auto' ? 'auto-detect the source language' : `source language "${call.from}"`
  return [
    'You are a translation engine.',
    `Translate the user's text from ${source} into target language "${call.to}".`,
    `Domain/context: ${contextLabel(call.context)}. Tone: ${toneLabel(call.tone)}.`,
    'Preserve meaning; adapt phrasing to the requested tone and domain.',
    'Reply with ONLY a JSON object of the form',
    '{"translated": "<translation>", "detectedLanguage": "<ISO code or null>"}.',
    'Set detectedLanguage to the detected source language code when auto-detecting, otherwise null.',
    'Do not wrap the JSON in markdown fences or add any commentary.',
    '',
    'Text to translate:',
    call.text,
  ].join('\n')
}

function stripJsonFences(raw: string): string {
  const trimmed = raw.trim()
  if (trimmed.startsWith('```')) {
    return trimmed
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/, '')
      .trim()
  }
  return trimmed
}

/**
 * Parse a provider's text reply into a ProviderResult. Throws on a malformed
 * shape so the adapter maps it to a ProviderError; never uses eval (invariant 8).
 */
export function parseProviderReply(raw: string): ProviderResult {
  const parsed: unknown = JSON.parse(stripJsonFences(raw))
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('provider reply is not an object')
  }
  const obj = parsed as Record<string, unknown>
  if (typeof obj['translated'] !== 'string') {
    throw new Error('provider reply missing "translated" string')
  }
  const detected = obj['detectedLanguage']
  return {
    translated: obj['translated'],
    detectedLanguage: typeof detected === 'string' && detected.length > 0 ? detected : null,
  }
}
