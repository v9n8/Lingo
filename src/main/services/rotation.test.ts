import { describe, it, expect } from 'vitest'
import { rotateOverKeys } from './rotation'
import type { RotationKeyStore } from './rotation'
import { ProviderError } from '../adapters/providers'

function fakeStore(keys: string[]): RotationKeyStore {
  const arr = [...keys]
  return {
    getKeys: () => arr,
    removeKeyAt: (_p, index) => {
      arr.splice(index, 1)
    },
  }
}

describe('rotateOverKeys — shared D4 loop (DJ5)', () => {
  it('returns missing when there are no keys (no attempt made)', async () => {
    let calls = 0
    const res = await rotateOverKeys('gemini', fakeStore([]), async () => {
      calls++
      return 'x'
    })
    expect(res.kind).toBe('missing')
    expect(calls).toBe(0)
  })

  it('returns success with the first key value', async () => {
    const used: string[] = []
    const res = await rotateOverKeys('gemini', fakeStore(['k0', 'k1']), async (key) => {
      used.push(key)
      return 'done'
    })
    expect(res).toEqual({ kind: 'success', value: 'done' })
    expect(used).toEqual(['k0'])
  })

  it('removes a permanently failing key and succeeds on the next', async () => {
    const store = fakeStore(['bad', 'good'])
    let attempt = 0
    const res = await rotateOverKeys('gemini', store, async () => {
      if (attempt++ === 0) throw new ProviderError('permanent', '401')
      return 'ok'
    })
    expect(res).toEqual({ kind: 'success', value: 'ok' })
    expect(store.getKeys('gemini')).toEqual(['good'])
  })

  it('keeps temporarily failing keys and ends unavailable', async () => {
    const store = fakeStore(['k0', 'k1'])
    const res = await rotateOverKeys('gemini', store, async () => {
      throw new ProviderError('temporary', '429')
    })
    expect(res.kind).toBe('unavailable')
    expect(store.getKeys('gemini')).toEqual(['k0', 'k1'])
  })

  it('returns exhausted when every key is permanently invalid', async () => {
    const store = fakeStore(['k0', 'k1'])
    const res = await rotateOverKeys('gemini', store, async () => {
      throw new ProviderError('permanent', '403')
    })
    expect(res.kind).toBe('exhausted')
    expect(store.getKeys('gemini')).toEqual([])
  })

  it('returns error on an unexpected non-ProviderError throw', async () => {
    const res = await rotateOverKeys('gemini', fakeStore(['k0']), async () => {
      throw new Error('boom')
    })
    expect(res.kind).toBe('error')
  })
})
