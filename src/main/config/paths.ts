import { app } from 'electron'
import { isAbsolute, join, relative, resolve } from 'node:path'

/** Absolute path of the app's config file (holds the API key). Confined to userData. */
export function configFilePath(): string {
  return join(app.getPath('userData'), 'config.json')
}

/**
 * Resolve `name` under `base` and reject anything that escapes it (security.md
 * invariant 5). Use for ANY filesystem path derived from renderer input — the
 * renderer never gets to name an absolute path or climb out with `..`.
 */
export function safeJoin(base: string, name: string): string {
  const target = resolve(base, name)
  const rel = relative(base, target)
  if (rel === '' || rel.startsWith('..') || isAbsolute(rel)) {
    throw new Error('path escapes the allowed base directory')
  }
  return target
}
