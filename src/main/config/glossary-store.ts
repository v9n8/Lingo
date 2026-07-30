import { readLingoJson, writeLingoJson } from './lingo-store'

// User-declared glossary terms, persisted in a dedicated .lingo store (OQ-C2=A)
// so they're reusable across every translation flow (IDEA-2) and kept out of
// config.json (which holds keys/settings). Non-secret data — the API key never
// lives here (invariant 4). All fs access goes through the confined lingo-store.

const GLOSSARY_FILE = 'glossary.json'

/** Persisted user terms. First-run-missing / corrupt file → [] (never throws to the caller). */
export function getUserGlossary(): string[] {
  try {
    const data = readLingoJson<unknown>(GLOSSARY_FILE)
    if (!Array.isArray(data)) return []
    return data.filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
  } catch {
    return []
  }
}

/** Add a term (deduped, case-sensitive) and return the updated list. */
export function addUserGlossaryTerm(term: string): string[] {
  const trimmed = term.trim()
  const current = getUserGlossary()
  if (current.includes(trimmed)) return current
  const next = [...current, trimmed]
  writeLingoJson(GLOSSARY_FILE, next)
  return next
}

/** Remove a term and return the updated list. */
export function removeUserGlossaryTerm(term: string): string[] {
  const trimmed = term.trim()
  const next = getUserGlossary().filter((t) => t !== trimmed)
  writeLingoJson(GLOSSARY_FILE, next)
  return next
}
