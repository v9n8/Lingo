import { describe, it, expect, vi } from 'vitest'

// The handler module imports electron; stub it so the guard can be tested in node.
vi.mock('electron', () => ({ ipcMain: { handle: vi.fn() } }))

import { isTranslateRequest } from './translate'

describe('isTranslateRequest (IPC input validation)', () => {
  it('accepts a well-formed request', () => {
    expect(isTranslateRequest({ text: 'hi', from: 'auto', to: 'en' })).toBe(true)
  })

  it('rejects a non-object payload', () => {
    expect(isTranslateRequest('nope')).toBe(false)
    expect(isTranslateRequest(null)).toBe(false)
  })

  it('rejects empty and oversized text', () => {
    expect(isTranslateRequest({ text: '', from: 'a', to: 'b' })).toBe(false)
    expect(isTranslateRequest({ text: 'x'.repeat(5001), from: 'a', to: 'b' })).toBe(false)
  })

  it('rejects missing fields', () => {
    expect(isTranslateRequest({ text: 'hi' })).toBe(false)
  })
})
