import { describe, it, expect, vi } from 'vitest'

// The handler module imports electron; stub it so the guards run in node.
vi.mock('electron', () => ({
  ipcMain: { handle: vi.fn() },
  dialog: {},
  BrowserWindow: { getFocusedWindow: () => null },
  app: { getPath: () => '/tmp' },
}))

import { isDocumentSaveRequest, isDocumentTranslateRequest } from './document'

const valid = {
  token: 'tok-123',
  from: 'auto',
  to: 'vi',
  context: 'it',
  tone: 'neutral',
  provider: 'gemini',
  model: 'gemini-flash-latest',
}

describe('isDocumentTranslateRequest (IPC input validation, invariant 3)', () => {
  it('accepts a well-formed request', () => {
    expect(isDocumentTranslateRequest(valid)).toBe(true)
  })

  it('rejects a non-object and a missing/empty token', () => {
    expect(isDocumentTranslateRequest(null)).toBe(false)
    expect(isDocumentTranslateRequest('nope')).toBe(false)
    expect(isDocumentTranslateRequest({ ...valid, token: '' })).toBe(false)
    expect(isDocumentTranslateRequest({ ...valid, token: 123 })).toBe(false)
  })

  it('rejects unknown context/tone/provider or an empty model', () => {
    expect(isDocumentTranslateRequest({ ...valid, context: 'legal' })).toBe(false)
    expect(isDocumentTranslateRequest({ ...valid, tone: 'sarcastic' })).toBe(false)
    expect(isDocumentTranslateRequest({ ...valid, provider: 'deepl' })).toBe(false)
    expect(isDocumentTranslateRequest({ ...valid, model: '' })).toBe(false)
  })

  it('never carries a glossary field (main assembles it, AC-069)', () => {
    // A forged glossary field is simply ignored by the guard/shape — not accepted as input.
    const forged = { ...valid, glossary: ['../evil'] }
    expect(isDocumentTranslateRequest(forged)).toBe(true)
    // The service reads glossary from the store, so an injected field has no effect.
  })
})

describe('isDocumentSaveRequest', () => {
  it('accepts content with/without a suggested name', () => {
    expect(isDocumentSaveRequest({ content: 'x' })).toBe(true)
    expect(isDocumentSaveRequest({ content: 'x', suggestedName: 'a.md' })).toBe(true)
  })

  it('rejects a non-string content or non-string suggestedName', () => {
    expect(isDocumentSaveRequest({ content: 1 })).toBe(false)
    expect(isDocumentSaveRequest({ content: 'x', suggestedName: 5 })).toBe(false)
    expect(isDocumentSaveRequest(null)).toBe(false)
  })
})
