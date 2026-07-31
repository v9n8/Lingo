import { describe, it, expect } from 'vitest'
import { vi } from 'vitest'

// key-store (imported transitively) reaches electron's app; stub it for node.
vi.mock('electron', () => ({ app: { getPath: () => '/tmp' } }))

import { runGrammarCheck } from './grammar'
import type { KeyStorePort } from './translate'
import { ProviderError } from '../adapters/providers'
import type { GrammarCall, ModelInfo, TranslationProvider } from '../adapters/providers'

const req = {
  text: 'i has a apple',
  panel: 'input',
  context: 'general',
  tone: 'neutral',
  provider: 'gemini',
  model: 'gemini-flash-latest',
} as const

function fakeStore(keys: string[], allowModel = true): KeyStorePort {
  const arr = [...keys]
  return {
    getKeys: () => arr,
    removeKeyAt: (_p, index) => {
      arr.splice(index, 1)
    },
    isModelAllowed: () => allowModel,
  }
}

/** Records the key each call used and yields a scripted outcome per attempt. */
function fakeProvider(outcomes: (ProviderError | 'ok')[]): {
  provider: TranslationProvider
  keysUsed: string[]
} {
  const keysUsed: string[] = []
  let attempt = 0
  const provider: TranslationProvider = {
    id: 'gemini',
    async translate() {
      return { translated: '', detectedLanguage: null }
    },
    async listModels(): Promise<ModelInfo[]> {
      return []
    },
    async checkGrammar(_call: GrammarCall, apiKey: string) {
      keysUsed.push(apiKey)
      const outcome = outcomes[attempt++]
      if (outcome instanceof ProviderError) throw outcome
      return { correctedText: 'I have an apple', issues: [{ segment: 'i has a apple', suggestion: 'I have an apple' }] }
    },
    async translateImage() {
      return { regions: [], detectedLanguage: null }
    },
  }
  return { provider, keysUsed }
}

describe('runGrammarCheck — model gate + rotation (D4)', () => {
  it('AC-052: a model outside the allowed set returns INVALID_INPUT before any adapter call', async () => {
    const { provider, keysUsed } = fakeProvider(['ok'])
    const res = await runGrammarCheck({ ...req, model: '../evil' }, provider, fakeStore(['k0'], false))
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.error.code).toBe('INVALID_INPUT')
    expect(keysUsed).toHaveLength(0)
  })

  it('AC-051: empty provider returns MISSING_API_KEY without calling the adapter', async () => {
    const { provider, keysUsed } = fakeProvider(['ok'])
    const res = await runGrammarCheck(req, provider, fakeStore([]))
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.error.code).toBe('MISSING_API_KEY')
    expect(keysUsed).toHaveLength(0)
  })

  it('AC-046: uses key[0] first and returns correctedText + issues', async () => {
    const { provider, keysUsed } = fakeProvider(['ok'])
    const res = await runGrammarCheck(req, provider, fakeStore(['k0', 'k1']))
    expect(res.ok).toBe(true)
    if (res.ok) {
      expect(res.data.correctedText).toBe('I have an apple')
      expect(res.data.issues).toHaveLength(1)
    }
    expect(keysUsed).toEqual(['k0'])
  })

  it('AC-053: a permanent failure removes key[0] and succeeds on key[1]', async () => {
    const store = fakeStore(['bad', 'good'])
    const { provider, keysUsed } = fakeProvider([new ProviderError('permanent', '401'), 'ok'])
    const res = await runGrammarCheck(req, provider, store)
    expect(res.ok).toBe(true)
    expect(keysUsed).toEqual(['bad', 'good'])
    expect(store.getKeys('gemini')).toEqual(['good']) // dead key removed
  })

  it('AC-053: a temporary failure keeps the key and ends with PROVIDER_UNAVAILABLE', async () => {
    const store = fakeStore(['k0', 'k1'])
    const { provider } = fakeProvider([new ProviderError('temporary', '429'), new ProviderError('temporary', '503')])
    const res = await runGrammarCheck(req, provider, store)
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.error.code).toBe('PROVIDER_UNAVAILABLE')
    expect(store.getKeys('gemini')).toEqual(['k0', 'k1']) // nothing removed
  })

  it('AC-053: draining every key permanently returns ALL_KEYS_EXHAUSTED', async () => {
    const store = fakeStore(['k0', 'k1'])
    const { provider } = fakeProvider([new ProviderError('permanent', '403'), new ProviderError('permanent', '401')])
    const res = await runGrammarCheck(req, provider, store)
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.error.code).toBe('ALL_KEYS_EXHAUSTED')
    expect(store.getKeys('gemini')).toEqual([])
  })

  it('AC-056: a malformed reply (non-ProviderError throw) maps to GRAMMAR_CHECK_FAILED', async () => {
    const provider: TranslationProvider = {
      id: 'gemini',
      async translate() {
        return { translated: '', detectedLanguage: null }
      },
      async listModels(): Promise<ModelInfo[]> {
        return []
      },
      async checkGrammar() {
        throw new Error('malformed body')
      },
      async translateImage() {
        return { regions: [], detectedLanguage: null }
      },
    }
    const res = await runGrammarCheck(req, provider, fakeStore(['k0']))
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.error.code).toBe('GRAMMAR_CHECK_FAILED')
  })
})
