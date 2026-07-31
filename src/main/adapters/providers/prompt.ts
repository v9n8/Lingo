import type { GrammarIssue, GrammarResult, ImageBBox, ImageTextRegion } from '@shared/ipc'
import { CONTEXTS, TONES } from '@shared/providers'
import type { GrammarCall, ImageProviderResult, ImageTranslateCall, ProviderResult, TranslateCall } from './types'

function contextLabel(id: TranslateCall['context']): string {
  return CONTEXTS.find((c) => c.id === id)?.label ?? id
}

function toneLabel(id: TranslateCall['tone']): string {
  return TONES.find((t) => t.id === id)?.label ?? id
}

// Extra prompt lines for the document flow. Undefined protectedTerms → [] so the
// text/grammar prompt is unchanged; an empty array still asks to keep structure.
function documentInstructions(protectedTerms: TranslateCall['protectedTerms']): string[] {
  if (protectedTerms === undefined) return []
  const lines = ['Preserve the original structure: keep paragraph breaks, headings and list markers.']
  if (protectedTerms.length > 0) {
    lines.push(`Keep these terms exactly as written, do NOT translate them: ${protectedTerms.join(', ')}.`)
  }
  return lines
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
    // Document-flow extras (FR-C2/FR-C3). Gated on protectedTerms being DEFINED
    // (the document flow always passes an array, even empty) so the accepted
    // text/grammar flows — which leave it undefined — build the exact same prompt.
    ...documentInstructions(call.protectedTerms),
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

/**
 * Build the grammar-check instruction shared by all providers. The provider
 * detects the text's own language (DI-4 — no hardcoded language list) and
 * corrects it under the selected context + tone. Asks for a strict JSON reply
 * so the adapter parses it with JSON.parse (no eval, invariant 8).
 */
export function buildGrammarPrompt(call: GrammarCall): string {
  return [
    'You are a grammar and writing assistant.',
    'Detect the language of the user text yourself and check it in that same language.',
    `Domain/context: ${contextLabel(call.context)}. Tone: ${toneLabel(call.tone)}.`,
    'Correct grammar, spelling and phrasing to fit the requested tone and domain; keep the meaning.',
    'Reply with ONLY a JSON object of the form',
    '{"correctedText": "<whole corrected text>", "issues": [{"segment": "<exact erroneous span from the text>", "suggestion": "<replacement>", "explanation": "<short reason>", "type": "<category>"}]}.',
    'segment must be copied verbatim from the text so it can be located. Give a short explanation and type per issue when possible.',
    'If there are no issues, return the original text as correctedText and an empty issues array.',
    'Do not wrap the JSON in markdown fences or add any commentary.',
    '',
    'Text to check:',
    call.text,
  ].join('\n')
}

function toGrammarIssue(raw: unknown): GrammarIssue | null {
  if (!raw || typeof raw !== 'object') return null
  const obj = raw as Record<string, unknown>
  if (typeof obj['segment'] !== 'string' || typeof obj['suggestion'] !== 'string') return null
  const explanation = obj['explanation']
  const type = obj['type']
  return {
    segment: obj['segment'],
    suggestion: obj['suggestion'],
    // DI-6: explanation/type are best-effort — omit when absent, still valid.
    ...(typeof explanation === 'string' && explanation.length > 0 ? { explanation } : {}),
    ...(typeof type === 'string' && type.length > 0 ? { type } : {}),
  }
}

/**
 * Parse a provider's grammar reply into a GrammarResult. Requires a string
 * `correctedText` and an array `issues`; malformed issues are dropped, but a
 * missing correctedText or non-array issues throws so the adapter maps it to a
 * ProviderError (AC-056). Never uses eval (invariant 8).
 */
export function parseGrammarReply(raw: string): GrammarResult {
  const parsed: unknown = JSON.parse(stripJsonFences(raw))
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('grammar reply is not an object')
  }
  const obj = parsed as Record<string, unknown>
  if (typeof obj['correctedText'] !== 'string') {
    throw new Error('grammar reply missing "correctedText" string')
  }
  if (!Array.isArray(obj['issues'])) {
    throw new Error('grammar reply missing "issues" array')
  }
  const issues = obj['issues'].map(toGrammarIssue).filter((i): i is GrammarIssue => i !== null)
  return { correctedText: obj['correctedText'], issues }
}

/**
 * Build the multimodal OCR+translate instruction (FR-B4). Carries the same
 * context + tone as text translation and asks for a strict JSON reply with one
 * region per text block; the bbox is NORMALIZED (0..1) and best-effort — the
 * model returns null when it cannot localize (OQ-B1). Parsed with JSON.parse, no
 * eval (invariant 8). The image itself is attached by each adapter as a separate
 * part, so this prompt is provider-agnostic.
 */
export function buildImageTranslatePrompt(call: ImageTranslateCall): string {
  const source = call.from === 'auto' ? 'auto-detect the source language' : `source language "${call.from}"`
  return [
    'You are an OCR and translation engine for images.',
    'Read every text region in the attached image and translate it.',
    `Translate from ${source} into target language "${call.to}".`,
    `Domain/context: ${contextLabel(call.context)}. Tone: ${toneLabel(call.tone)}.`,
    'For each distinct text region return its source text, its translation, and a bounding box.',
    'The bounding box must be NORMALIZED to the image: x, y, w, h each a number in 0..1',
    '(x,y = top-left corner; w,h = width/height as fractions). If you cannot locate a region, set its bbox to null.',
    'Reply with ONLY a JSON object of the form',
    '{"regions": [{"bbox": {"x": 0.1, "y": 0.1, "w": 0.3, "h": 0.05}, "sourceText": "<original>", "translatedText": "<translation>"}], "detectedLanguage": "<ISO code or null>"}.',
    'Set detectedLanguage to the detected source language code when auto-detecting, otherwise null.',
    'If the image contains no text, return an empty regions array.',
    'Do not wrap the JSON in markdown fences or add any commentary.',
  ].join('\n')
}

function toBBox(raw: unknown): ImageBBox | null {
  if (!raw || typeof raw !== 'object') return null
  const obj = raw as Record<string, unknown>
  const { x, y, w, h } = obj
  if (typeof x !== 'number' || typeof y !== 'number' || typeof w !== 'number' || typeof h !== 'number') return null
  // Best-effort: a coordinate outside [0..1] is unusable for the overlay, so drop
  // the box and let the renderer fall back to a list row (OQ-B1).
  const inRange = [x, y, w, h].every((n) => Number.isFinite(n) && n >= 0 && n <= 1)
  return inRange ? { x, y, w, h } : null
}

function toRegion(raw: unknown): ImageTextRegion | null {
  if (!raw || typeof raw !== 'object') return null
  const obj = raw as Record<string, unknown>
  if (typeof obj['sourceText'] !== 'string' || typeof obj['translatedText'] !== 'string') return null
  return {
    bbox: toBBox(obj['bbox']),
    sourceText: obj['sourceText'],
    translatedText: obj['translatedText'],
  }
}

/**
 * Parse a provider's image reply into an ImageProviderResult. Requires a
 * `regions` array; malformed regions are dropped, a bad bbox degrades to null,
 * but a missing/non-array `regions` throws so the adapter maps it to a
 * ProviderError (AC-080). Never uses eval (invariant 8).
 */
export function parseImageReply(raw: string): ImageProviderResult {
  const parsed: unknown = JSON.parse(stripJsonFences(raw))
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('image reply is not an object')
  }
  const obj = parsed as Record<string, unknown>
  if (!Array.isArray(obj['regions'])) {
    throw new Error('image reply missing "regions" array')
  }
  const regions = obj['regions'].map(toRegion).filter((r): r is ImageTextRegion => r !== null)
  const detected = obj['detectedLanguage']
  return {
    regions,
    detectedLanguage: typeof detected === 'string' && detected.length > 0 ? detected : null,
  }
}
