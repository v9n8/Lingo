// Domain types shared main ↔ renderer (non-IPC-contract shapes live here).

export type ThemeMode = 'light' | 'dark' | 'system'

/** A translation language option shown in the renderer selectors. */
export interface LanguageOption {
  code: string
  label: string
}

export const LANGUAGES: readonly LanguageOption[] = [
  { code: 'auto', label: 'Detect language' },
  { code: 'en', label: 'English' },
  { code: 'vi', label: 'Vietnamese' },
  { code: 'ja', label: 'Japanese' },
  { code: 'zh', label: 'Chinese' },
  { code: 'ko', label: 'Korean' },
  { code: 'fr', label: 'French' },
] as const

/** Runtime guard — main validates a renderer-supplied language code (invariant 3). */
export function isKnownLanguage(x: unknown): x is string {
  return typeof x === 'string' && LANGUAGES.some((l) => l.code === x)
}
