import { app } from 'electron'
import { existsSync, realpathSync } from 'node:fs'
import { dirname, isAbsolute, join, relative, resolve } from 'node:path'

/**
 * Absolute path of the app's config file (holds the API key). A main-owned
 * constant under the `.lingo` root — never renderer-derived, so no traversal
 * surface (invariant 5). No migration of a pre-existing `<userData>/config.json`.
 */
export function configFilePath(): string {
  return join(lingoRootPath(), 'config.json')
}

/**
 * Single source of truth for the local storage root: `<userData>/.lingo`
 * (D7). Everything under `.lingo` is local-only, non-secret data — the API
 * key never lives here (security.md invariant 4); it stays in config.json.
 */
export function lingoRootPath(): string {
  return join(app.getPath('userData'), '.lingo')
}

/** Longest existing ancestor of `target` (the target leaf may not exist yet on write). */
function longestExistingAncestor(target: string): string {
  let current = target
  while (!existsSync(current)) {
    const parent = dirname(current)
    if (parent === current) return current // reached the filesystem root
    current = parent
  }
  return current
}

/**
 * Resolve a renderer/consumer-supplied relative path against the `.lingo` root
 * and confine it there (security.md invariant 5). Two guards:
 *   1. lexical — `safeJoin` rejects `..` and absolute escapes;
 *   2. symlink — resolve symlinks on the longest EXISTING ancestor and confirm
 *      the real path stays inside the real root, so a symlinked directory can't
 *      redirect writes/reads outside `.lingo`.
 * Requires the root to exist (ensureLingoRoot runs first at startup).
 */
export function resolveLingoPath(relativePath: string): string {
  const root = lingoRootPath()
  const target = safeJoin(root, relativePath)
  const realRoot = realpathSync(root)
  const realExisting = realpathSync(longestExistingAncestor(target))
  const rel = relative(realRoot, realExisting)
  if (rel !== '' && (rel.startsWith('..') || isAbsolute(rel))) {
    throw new Error('path escapes the .lingo root')
  }
  return target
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
