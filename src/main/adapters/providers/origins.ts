import type { Provider } from '@shared/providers'

// Per-provider API hosts. These are the stable public API origins; the model
// IDs and request paths live in each adapter. This map is the SINGLE source of
// truth for the SSRF allowlist (security.md invariant 7, AC-030) — the CSP
// builder in main/index.ts imports ALLOWED_ORIGINS so the two cannot drift.
export const PROVIDER_ORIGINS: Record<Provider, string> = {
  gemini: 'https://generativelanguage.googleapis.com',
  claude: 'https://api.anthropic.com',
  openai: 'https://api.openai.com',
}

export const ALLOWED_ORIGINS: ReadonlySet<string> = new Set(Object.values(PROVIDER_ORIGINS))

/**
 * Reject any outbound URL whose origin is not allowlisted. Each adapter calls
 * this before fetch; the URL is a compile-time constant, never renderer-derived.
 */
export function assertAllowlisted(url: string): void {
  const origin = new URL(url).origin
  if (!ALLOWED_ORIGINS.has(origin)) {
    throw new Error(`blocked non-allowlisted provider origin: ${origin}`)
  }
}
