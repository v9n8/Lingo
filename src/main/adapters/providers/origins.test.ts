import { describe, it, expect } from 'vitest'
import { ALLOWED_ORIGINS, PROVIDER_ORIGINS, assertAllowlisted } from './origins'

describe('SSRF allowlist (AC-030, invariant 7)', () => {
  it('accepts every provider origin', () => {
    for (const origin of Object.values(PROVIDER_ORIGINS)) {
      expect(() => assertAllowlisted(`${origin}/v1/whatever`)).not.toThrow()
    }
    expect(ALLOWED_ORIGINS.size).toBe(Object.keys(PROVIDER_ORIGINS).length)
  })

  it('rejects any non-allowlisted origin', () => {
    expect(() => assertAllowlisted('https://evil.example.com/steal')).toThrow()
    expect(() => assertAllowlisted('http://api.anthropic.com/v1')).toThrow() // scheme mismatch
  })
})
