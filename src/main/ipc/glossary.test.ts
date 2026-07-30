import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { Result } from '@shared/ipc'

const handlers = new Map<string, (...args: unknown[]) => unknown>()
vi.mock('electron', () => ({
  ipcMain: { handle: (channel: string, cb: (...a: unknown[]) => unknown) => handlers.set(channel, cb) },
  app: { getPath: () => '/tmp' },
}))

const getUserGlossary = vi.fn(() => ['API'])
const addUserGlossaryTerm = vi.fn((t: string) => ['API', t])
const removeUserGlossaryTerm = vi.fn((t: string): string[] => {
  void t
  return []
})
vi.mock('../config/glossary-store', () => ({
  getUserGlossary: () => getUserGlossary(),
  addUserGlossaryTerm: (t: string) => addUserGlossaryTerm(t),
  removeUserGlossaryTerm: (t: string) => removeUserGlossaryTerm(t),
}))

import { registerGlossaryIpc } from './glossary'
import { IPC } from '@shared/ipc'

function invoke(channel: string, ...args: unknown[]): Result<string[]> {
  return handlers.get(channel)!(null, ...args) as Result<string[]>
}

beforeEach(() => {
  handlers.clear()
  vi.clearAllMocks()
  registerGlossaryIpc()
})

describe('glossary IPC validation (invariant 3)', () => {
  it('get returns the persisted terms', () => {
    const res = invoke(IPC.glossaryGet)
    expect(res).toEqual({ ok: true, data: ['API'] })
  })

  it('rejects an empty/blank/non-string add term without delegating', () => {
    expect(invoke(IPC.glossaryAdd, '   ').ok).toBe(false)
    expect(invoke(IPC.glossaryAdd, 123).ok).toBe(false)
    expect(invoke(IPC.glossaryAdd, 'x'.repeat(200)).ok).toBe(false) // over MAX_GLOSSARY_TERM_LENGTH
    expect(addUserGlossaryTerm).not.toHaveBeenCalled()
  })

  it('delegates a valid add term', () => {
    const res = invoke(IPC.glossaryAdd, 'Kubernetes')
    expect(addUserGlossaryTerm).toHaveBeenCalledWith('Kubernetes')
    expect(res.ok).toBe(true)
  })

  it('rejects an empty remove term and delegates a valid one', () => {
    expect(invoke(IPC.glossaryRemove, '  ').ok).toBe(false)
    expect(removeUserGlossaryTerm).not.toHaveBeenCalled()
    invoke(IPC.glossaryRemove, 'API')
    expect(removeUserGlossaryTerm).toHaveBeenCalledWith('API')
  })
})
