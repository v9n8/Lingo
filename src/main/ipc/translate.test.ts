import { describe, it, expect, vi } from 'vitest'

// The handler module imports electron; stub it so the guard can be tested in node.
vi.mock('electron', () => ({ ipcMain: { handle: vi.fn() }, app: { getPath: () => '/tmp' } }))

import { isTranslateRequest } from './translate'

const valid = {
  text: 'hi',
  from: 'auto',
  to: 'vi',
  context: 'general',
  tone: 'neutral',
  provider: 'gemini',
  model: 'gemini-flash-latest',
}

describe('isTranslateRequest (IPC input validation)', () => {
  it('accepts a well-formed request', () => {
    expect(isTranslateRequest(valid)).toBe(true)
  })

  it('rejects a non-object payload', () => {
    expect(isTranslateRequest('nope')).toBe(false)
    expect(isTranslateRequest(null)).toBe(false)
  })

  it('rejects empty and oversized text', () => {
    expect(isTranslateRequest({ ...valid, text: '' })).toBe(false)
    expect(isTranslateRequest({ ...valid, text: 'x'.repeat(5001) })).toBe(false)
  })

  it('rejects unknown context or tone (invariant 3)', () => {
    expect(isTranslateRequest({ ...valid, context: 'legal' })).toBe(false)
    expect(isTranslateRequest({ ...valid, tone: 'sarcastic' })).toBe(false)
    expect(isTranslateRequest({ ...valid, context: undefined })).toBe(false)
  })

  it('rejects an unknown provider or empty/non-string model (DJ7 shape)', () => {
    expect(isTranslateRequest({ ...valid, provider: 'deepl' })).toBe(false)
    expect(isTranslateRequest({ ...valid, model: '' })).toBe(false)
    expect(isTranslateRequest({ ...valid, model: 123 })).toBe(false)
    expect(isTranslateRequest({ ...valid, model: undefined })).toBe(false)
  })

  it('rejects missing fields', () => {
    expect(isTranslateRequest({ text: 'hi' })).toBe(false)
  })
})
