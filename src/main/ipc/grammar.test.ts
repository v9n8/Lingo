import { describe, it, expect, vi } from 'vitest'

// The handler module imports electron; stub it so the guard can be tested in node.
vi.mock('electron', () => ({ ipcMain: { handle: vi.fn() }, app: { getPath: () => '/tmp' } }))

import { isGrammarRequest } from './grammar'

const valid = {
  text: 'i has a apple',
  panel: 'input',
  context: 'general',
  tone: 'neutral',
  provider: 'gemini',
  model: 'gemini-flash-latest',
}

describe('isGrammarRequest (IPC input validation)', () => {
  it('accepts a well-formed request for both panels', () => {
    expect(isGrammarRequest(valid)).toBe(true)
    expect(isGrammarRequest({ ...valid, panel: 'output' })).toBe(true)
  })

  it('rejects a non-object payload', () => {
    expect(isGrammarRequest('nope')).toBe(false)
    expect(isGrammarRequest(null)).toBe(false)
  })

  it('AC-051: rejects empty and oversized text', () => {
    expect(isGrammarRequest({ ...valid, text: '' })).toBe(false)
    expect(isGrammarRequest({ ...valid, text: 'x'.repeat(5001) })).toBe(false)
  })

  it('rejects an unknown panel', () => {
    expect(isGrammarRequest({ ...valid, panel: 'both' })).toBe(false)
    expect(isGrammarRequest({ ...valid, panel: undefined })).toBe(false)
  })

  it('rejects unknown context or tone (invariant 3)', () => {
    expect(isGrammarRequest({ ...valid, context: 'legal' })).toBe(false)
    expect(isGrammarRequest({ ...valid, tone: 'sarcastic' })).toBe(false)
  })

  it('AC-052: rejects an unknown provider or empty/non-string model (shape gate)', () => {
    expect(isGrammarRequest({ ...valid, provider: 'deepl' })).toBe(false)
    expect(isGrammarRequest({ ...valid, model: '' })).toBe(false)
    expect(isGrammarRequest({ ...valid, model: 123 })).toBe(false)
  })

  it('rejects missing fields', () => {
    expect(isGrammarRequest({ text: 'hi' })).toBe(false)
  })
})
