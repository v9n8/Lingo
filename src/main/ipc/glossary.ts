import { ipcMain } from 'electron'
import { IPC } from '@shared/ipc'
import type { Result } from '@shared/ipc'
import { isGlossaryTerm } from '@shared/glossary'
import { addUserGlossaryTerm, getUserGlossary, removeUserGlossaryTerm } from '../config/glossary-store'

function invalidTerm(): Result<string[]> {
  return { ok: false, error: { code: 'INVALID_INPUT', message: 'Glossary term must be a non-empty string' } }
}

function persist(op: () => string[]): Result<string[]> {
  try {
    return { ok: true, data: op() }
  } catch {
    // Never leak the fs error/path across IPC (coding-guide.md § Errors).
    return { ok: false, error: { code: 'CONFIG_WRITE_FAILED', message: 'Could not save glossary' } }
  }
}

export function registerGlossaryIpc(): void {
  ipcMain.handle(IPC.glossaryGet, (): Result<string[]> => persist(getUserGlossary))

  // Every arg is treated as hostile (invariant 3): a term must be a bounded,
  // non-empty trimmed string before it reaches the store or a prompt.
  ipcMain.handle(IPC.glossaryAdd, (_e, term: unknown): Result<string[]> => {
    if (!isGlossaryTerm(term)) return invalidTerm()
    return persist(() => addUserGlossaryTerm(term))
  })

  ipcMain.handle(IPC.glossaryRemove, (_e, term: unknown): Result<string[]> => {
    if (typeof term !== 'string' || term.trim().length === 0) return invalidTerm()
    return persist(() => removeUserGlossaryTerm(term))
  })
}
