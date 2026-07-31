import { describe, it, expect, vi } from 'vitest'

// The handler module imports electron; stub it so the guard runs in node.
vi.mock('electron', () => ({
  ipcMain: { handle: vi.fn() },
  app: { getPath: () => '/tmp' },
}))

import { isImageTranslateRequest } from './image'
import { MAX_IMAGE_BYTES } from '@shared/ipc'

const valid = {
  bytes: Uint8Array.from([0x89, 0x50, 0x4e, 0x47]),
  ext: '.png',
  from: 'auto',
  to: 'vi',
  context: 'it',
  tone: 'neutral',
  provider: 'gemini',
  model: 'gemini-flash-latest',
}

describe('isImageTranslateRequest (IPC input validation, invariant 3)', () => {
  it('accepts a well-formed request', () => {
    expect(isImageTranslateRequest(valid)).toBe(true)
  })

  it('rejects a non-object', () => {
    expect(isImageTranslateRequest(null)).toBe(false)
    expect(isImageTranslateRequest('nope')).toBe(false)
  })

  it('rejects non-Uint8Array, empty or oversized bytes (AC-082 DoS guard)', () => {
    expect(isImageTranslateRequest({ ...valid, bytes: [0x89, 0x50] })).toBe(false)
    expect(isImageTranslateRequest({ ...valid, bytes: 'AAAA' })).toBe(false)
    expect(isImageTranslateRequest({ ...valid, bytes: new Uint8Array() })).toBe(false)
    expect(isImageTranslateRequest({ ...valid, bytes: new Uint8Array(MAX_IMAGE_BYTES + 1) })).toBe(false)
  })

  it('rejects a missing/empty ext or model', () => {
    expect(isImageTranslateRequest({ ...valid, ext: '' })).toBe(false)
    expect(isImageTranslateRequest({ ...valid, ext: 123 })).toBe(false)
    expect(isImageTranslateRequest({ ...valid, model: '' })).toBe(false)
  })

  it('rejects unknown context/tone/provider', () => {
    expect(isImageTranslateRequest({ ...valid, context: 'legal' })).toBe(false)
    expect(isImageTranslateRequest({ ...valid, tone: 'sarcastic' })).toBe(false)
    expect(isImageTranslateRequest({ ...valid, provider: 'deepl' })).toBe(false)
  })
})
