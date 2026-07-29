import { describe, it, expect, vi } from 'vitest'

// AC: translating with no configured key returns MISSING_API_KEY (never calls
// the network, never leaks). Mock the config so loadApiKey() returns null.
vi.mock('../config/api-key', () => ({ loadApiKey: () => null }))

import { translate } from './translate'

describe('translate service', () => {
  it('returns MISSING_API_KEY when no key is configured', async () => {
    const res = await translate({ text: 'hello', from: 'auto', to: 'vi' })
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.error.code).toBe('MISSING_API_KEY')
  })
})
