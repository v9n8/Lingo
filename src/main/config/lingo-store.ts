import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { lingoRootPath, resolveLingoPath } from './paths'

// Confined local storage under <userData>/.lingo for non-secret app data
// (session/report/history for later epics). Every read/write goes through
// resolveLingoPath so no caller touches a raw fs path (security.md invariant
// 5). The API key is NOT stored here — it stays in config.json via key-store
// (invariant 4); this module never imports or reads it.

/**
 * Create the `.lingo` root if absent. Idempotent and non-clobbering: `recursive`
 * is a no-op when the directory (and its contents) already exist. Runs at
 * startup before any resolveLingoPath call, which requires the root to exist.
 */
export function ensureLingoRoot(): void {
  mkdirSync(lingoRootPath(), { recursive: true })
}

/** Read and parse a JSON file confined to `.lingo`. Throws on missing/corrupt file. */
export function readLingoJson<T>(relativePath: string): T {
  const path = resolveLingoPath(relativePath)
  return JSON.parse(readFileSync(path, 'utf-8')) as T
}

/** Write `data` as JSON to a path confined to `.lingo`, creating parent dirs. */
export function writeLingoJson(relativePath: string, data: unknown): void {
  const path = resolveLingoPath(relativePath)
  mkdirSync(dirname(path), { recursive: true }) // parent is inside the confined root
  writeFileSync(path, JSON.stringify(data, null, 2))
}

/** Write UTF-8 text to a path confined to `.lingo`, creating parent dirs (e.g. exported reports). */
export function writeLingoText(relativePath: string, text: string): void {
  const path = resolveLingoPath(relativePath)
  mkdirSync(dirname(path), { recursive: true }) // parent is inside the confined root
  writeFileSync(path, text, 'utf-8')
}
