import { describe, it, expect } from 'vitest'
import {
  CONTEXTS,
  DEFAULT_CONTEXT,
  DEFAULT_TONE,
  PROVIDERS,
  TONES,
  isContextId,
  isProvider,
  isToneId,
} from './providers'

describe('provider/context/tone constants and guards (AC-004)', () => {
  it('every listed provider/context/tone passes its own guard (single source of truth)', () => {
    expect(PROVIDERS.every(isProvider)).toBe(true)
    expect(CONTEXTS.every((c) => isContextId(c.id))).toBe(true)
    expect(TONES.every((t) => isToneId(t.id))).toBe(true)
  })

  it('rejects values outside the frozen lists', () => {
    expect(isProvider('deepl')).toBe(false)
    expect(isProvider('claude')).toBe(false) // AC-003 — Claude removed from the provider surface
    expect(isContextId('legal')).toBe(false)
    expect(isToneId('sarcastic')).toBe(false)
    expect(isProvider(42)).toBe(false)
  })

  it('defaults are members of their lists', () => {
    expect(isContextId(DEFAULT_CONTEXT)).toBe(true)
    expect(isToneId(DEFAULT_TONE)).toBe(true)
  })
})
