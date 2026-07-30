// Context-derived protected glossary terms — the single source of truth for the
// keywords the document flow asks the provider to keep verbatim (FR-C3, AC-068).
// Mirrors the providers.ts pattern: adding a term is a one-line change here. The
// renderer never sends the glossary on a translate request — main assembles the
// protected-term set server-side from this table + the persisted user glossary
// (AC-069), so a forged renderer payload cannot inject or strip a term.

import type { ContextId } from './providers'

export const GLOSSARY_BY_CONTEXT: Record<ContextId, readonly string[]> = {
  general: [],
  // Common technical tokens/commands that must survive translation unchanged.
  it: [
    'API',
    'CLI',
    'URL',
    'JSON',
    'HTTP',
    'HTTPS',
    'localhost',
    'null',
    'boolean',
    'async',
    'callback',
    'endpoint',
    'token',
    'commit',
    'branch',
    'backend',
    'frontend',
    'runtime',
    'framework',
  ],
}

// Upper bound so a hostile/oversized glossary term can't bloat a prompt (invariant 3).
export const MAX_GLOSSARY_TERM_LENGTH = 100

/** Runtime guard for a user-supplied glossary term (trimmed, non-empty, bounded). */
export function isGlossaryTerm(x: unknown): x is string {
  if (typeof x !== 'string') return false
  const trimmed = x.trim()
  return trimmed.length > 0 && trimmed.length <= MAX_GLOSSARY_TERM_LENGTH
}
