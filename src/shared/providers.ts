// Providers, translation context and tone — the single source of truth shared by
// main and renderer. Adding a provider/context/tone is a one-line change here
// (FR-E1/FR-F1, AC-004): no value is duplicated across components or handlers.

export type Provider = 'gemini' | 'claude' | 'openai'

export const PROVIDERS: readonly Provider[] = ['gemini', 'claude', 'openai'] as const

export interface ProviderOption {
  id: Provider
  label: string
}

export const PROVIDER_OPTIONS: readonly ProviderOption[] = [
  { id: 'gemini', label: 'Google Gemini' },
  { id: 'claude', label: 'Anthropic Claude' },
  { id: 'openai', label: 'OpenAI' },
] as const

export type ContextId = 'general' | 'it'

export interface ContextOption {
  id: ContextId
  label: string
}

export const CONTEXTS: readonly ContextOption[] = [
  { id: 'general', label: 'General' },
  { id: 'it', label: 'IT / Technical' },
] as const

export const DEFAULT_CONTEXT: ContextId = 'general'

export type ToneId = 'neutral' | 'polite' | 'apology' | 'thanks'

export interface ToneOption {
  id: ToneId
  label: string
}

export const TONES: readonly ToneOption[] = [
  { id: 'neutral', label: 'Neutral' },
  { id: 'polite', label: 'Polite' },
  { id: 'apology', label: 'Apology' },
  { id: 'thanks', label: 'Thanks' },
] as const

export const DEFAULT_TONE: ToneId = 'neutral'

// Fallback model per provider (DJ6, AC-044): the exact ids the adapters used to
// hardcode. The single source of truth for the default model — used when a
// provider has not been synced yet so translation still works, and as the only
// model accepted by isModelAllowed before a sync (main-side).
export const DEFAULT_MODELS: Record<Provider, string> = {
  gemini: 'gemini-flash-latest',
  claude: 'claude-opus-4-8',
  openai: 'gpt-4o-mini',
}

// Runtime guards — main validates every IPC arg against the frozen lists
// (invariant 3). Narrow `unknown`; never cast blindly.
export function isProvider(x: unknown): x is Provider {
  return typeof x === 'string' && PROVIDERS.includes(x as Provider)
}

export function isContextId(x: unknown): x is ContextId {
  return typeof x === 'string' && CONTEXTS.some((c) => c.id === x)
}

export function isToneId(x: unknown): x is ToneId {
  return typeof x === 'string' && TONES.some((t) => t.id === x)
}
