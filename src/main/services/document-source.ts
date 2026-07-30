import { randomUUID } from 'node:crypto'
import { readFileSync, statSync } from 'node:fs'
import { basename, extname } from 'node:path'
import { MAX_DOCUMENT_BYTES, SUPPORTED_DOC_EXTS } from '@shared/ipc'
import type { PickedDocument } from '@shared/ipc'

// The trust-boundary keeper for document paths (invariant 5). The renderer never
// names a filesystem path: main registers the absolute path chosen via the native
// open-dialog and hands back an OPAQUE token. Translation later resolves the token
// to that main-owned path — a forged/`../`/absolute value can only arrive AS a
// token, and an unknown token is rejected. Only Node fs here, no Electron/IPC
// types, so the reader is unit-testable.

interface SourceEntry {
  absPath: string
  ext: string
}

const sources = new Map<string, SourceEntry>()

/** The codes readSource can raise; the service maps them to the IPC error envelope. */
export type DocumentSourceCode = 'INVALID_TOKEN' | 'UNSUPPORTED_FORMAT' | 'TOO_LARGE' | 'READ_FAILED'

export class DocumentSourceError extends Error {
  constructor(public readonly code: DocumentSourceCode) {
    super(code)
    this.name = 'DocumentSourceError'
  }
}

export function isSupportedExt(ext: string): boolean {
  return (SUPPORTED_DOC_EXTS as readonly string[]).includes(ext.toLowerCase())
}

/**
 * Register a main-owned absolute path (from the open-dialog) and return
 * renderer-safe metadata. Rejects an unsupported extension before anything else
 * so the pick surfaces UNSUPPORTED_FORMAT without a provider call (AC-067).
 */
export function registerSource(absPath: string): PickedDocument {
  const ext = extname(absPath).toLowerCase()
  if (!isSupportedExt(ext)) throw new DocumentSourceError('UNSUPPORTED_FORMAT')
  const sizeBytes = statSync(absPath).size
  if (sizeBytes > MAX_DOCUMENT_BYTES) throw new DocumentSourceError('TOO_LARGE')
  const token = randomUUID()
  sources.set(token, { absPath, ext })
  return { token, name: basename(absPath), ext, sizeBytes }
}

export interface DocumentContent {
  text: string
  ext: string
}

/** Read a previously-registered document by token, re-checking ext + size guards. */
export function readSource(token: string): DocumentContent {
  const entry = sources.get(token)
  if (!entry) throw new DocumentSourceError('INVALID_TOKEN')
  if (!isSupportedExt(entry.ext)) throw new DocumentSourceError('UNSUPPORTED_FORMAT')
  let size: number
  try {
    size = statSync(entry.absPath).size
  } catch {
    throw new DocumentSourceError('READ_FAILED')
  }
  if (size > MAX_DOCUMENT_BYTES) throw new DocumentSourceError('TOO_LARGE')
  try {
    return { text: readFileSync(entry.absPath, 'utf-8'), ext: entry.ext }
  } catch {
    throw new DocumentSourceError('READ_FAILED')
  }
}
