import { describe, it, expect, vi } from 'vitest'

// translate-document transitively imports key-store (electron app path); stub it.
vi.mock('electron', () => ({ app: { getPath: () => '/tmp' } }))

import { assembleProtectedTerms, runDocumentTranslation } from './translate-document'
import type { DocumentStorePort, SourceReader } from './translate-document'
import { DocumentSourceError } from './document-source'
import { ProviderError } from '../adapters/providers'
import type { ModelInfo, TranslateCall, TranslationProvider } from '../adapters/providers'

const req = {
  token: 't1',
  from: 'auto',
  to: 'vi',
  context: 'it',
  tone: 'neutral',
  provider: 'gemini',
  model: 'gemini-flash-latest',
} as const

function fakeStore(over: Partial<DocumentStorePort> = {}): DocumentStorePort {
  return {
    getKeys: () => ['k0'],
    removeKeyAt: () => {},
    isModelAllowed: () => true,
    getConsent: () => true,
    getUserGlossary: () => [],
    ...over,
  }
}

function fakeReader(text: string): SourceReader {
  return { read: () => ({ text, ext: '.md' }) }
}

// Echoes each chunk back and records the protectedTerms it received.
function echoProvider(): { provider: TranslationProvider; calls: TranslateCall[] } {
  const calls: TranslateCall[] = []
  const provider: TranslationProvider = {
    id: 'gemini',
    async translate(call: TranslateCall) {
      calls.push(call)
      return { translated: `[${call.text}]`, detectedLanguage: 'en' }
    },
    async listModels(): Promise<ModelInfo[]> {
      return []
    },
    async checkGrammar() {
      return { correctedText: '', issues: [] }
    },
    async translateImage() {
      return { regions: [], detectedLanguage: null }
    },
  }
  return { provider, calls }
}

describe('runDocumentTranslation', () => {
  it('AC-070: no consent → CLOUD_CONSENT_REQUIRED without reading or calling the provider', async () => {
    const read = vi.fn()
    const { provider, calls } = echoProvider()
    const res = await runDocumentTranslation(req, provider, fakeStore({ getConsent: () => false }), { read })
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.error.code).toBe('CLOUD_CONSENT_REQUIRED')
    expect(read).not.toHaveBeenCalled()
    expect(calls).toHaveLength(0)
  })

  it('AC-038 parity: a disallowed model returns INVALID_INPUT before any provider call', async () => {
    const { provider, calls } = echoProvider()
    const res = await runDocumentTranslation(req, provider, fakeStore({ isModelAllowed: () => false }), fakeReader('x'))
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.error.code).toBe('INVALID_INPUT')
    expect(calls).toHaveLength(0)
  })

  it('AC-067: an unsupported-format read error maps to UNSUPPORTED_FORMAT', async () => {
    const { provider } = echoProvider()
    const reader: SourceReader = {
      read: () => {
        throw new DocumentSourceError('UNSUPPORTED_FORMAT')
      },
    }
    const res = await runDocumentTranslation(req, provider, fakeStore(), reader)
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.error.code).toBe('UNSUPPORTED_FORMAT')
  })

  it('AC-072: an invalid token maps to INVALID_INPUT', async () => {
    const { provider } = echoProvider()
    const reader: SourceReader = {
      read: () => {
        throw new DocumentSourceError('INVALID_TOKEN')
      },
    }
    const res = await runDocumentTranslation(req, provider, fakeStore(), reader)
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.error.code).toBe('INVALID_INPUT')
  })

  it('a read failure maps to DOC_READ_FAILED', async () => {
    const { provider } = echoProvider()
    const reader: SourceReader = {
      read: () => {
        throw new DocumentSourceError('READ_FAILED')
      },
    }
    const res = await runDocumentTranslation(req, provider, fakeStore(), reader)
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.error.code).toBe('DOC_READ_FAILED')
  })

  it('AC-066: translates each chunk, preserves structure, and reports chunkCount', async () => {
    const block = 'z'.repeat(3000)
    const text = [block, block].join('\n\n') // two packed chunks
    const { provider, calls } = echoProvider()
    const res = await runDocumentTranslation(req, provider, fakeStore(), fakeReader(text))
    expect(res.ok).toBe(true)
    if (res.ok) {
      expect(res.data.chunkCount).toBe(calls.length)
      expect(res.data.chunkCount).toBeGreaterThan(1)
      // The original blank-line separator survives the rejoin (identity-ish echo).
      expect(res.data.translated).toContain('\n\n')
      expect(res.data.detectedLanguage).toBe('en')
    }
  })

  it('AC-068: passes context + user glossary terms to the provider as protectedTerms', async () => {
    const { provider, calls } = echoProvider()
    const store = fakeStore({ getUserGlossary: () => ['Kubernetes'] })
    await runDocumentTranslation(req, provider, store, fakeReader('run the API'))
    expect(calls[0].protectedTerms).toContain('API') // context=it constant
    expect(calls[0].protectedTerms).toContain('Kubernetes') // persisted user term
  })

  it('maps an unexpected provider throw to DOC_TRANSLATE_FAILED', async () => {
    const provider: TranslationProvider = {
      id: 'gemini',
      async translate() {
        throw new Error('boom')
      },
      async listModels(): Promise<ModelInfo[]> {
        return []
      },
      async checkGrammar() {
        return { correctedText: '', issues: [] }
      },
      async translateImage() {
        return { regions: [], detectedLanguage: null }
      },
    }
    const res = await runDocumentTranslation(req, provider, fakeStore(), fakeReader('x'))
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.error.code).toBe('DOC_TRANSLATE_FAILED')
  })

  it('a permanent key failure that drains all keys returns ALL_KEYS_EXHAUSTED', async () => {
    const keys = ['bad']
    const store = fakeStore({
      getKeys: () => keys,
      removeKeyAt: (_p, i) => {
        keys.splice(i, 1)
      },
    })
    const provider: TranslationProvider = {
      id: 'gemini',
      async translate() {
        throw new ProviderError('permanent', '401')
      },
      async listModels(): Promise<ModelInfo[]> {
        return []
      },
      async checkGrammar() {
        return { correctedText: '', issues: [] }
      },
      async translateImage() {
        return { regions: [], detectedLanguage: null }
      },
    }
    const res = await runDocumentTranslation(req, provider, store, fakeReader('x'))
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.error.code).toBe('ALL_KEYS_EXHAUSTED')
  })
})

describe('assembleProtectedTerms', () => {
  it('unions context constants with user terms, trims and dedupes', () => {
    const terms = assembleProtectedTerms('it', ['  API  ', 'Kubernetes', 'Kubernetes'])
    expect(terms).toContain('API')
    expect(terms).toContain('Kubernetes')
    expect(terms.filter((t) => t === 'API')).toHaveLength(1) // 'API' constant + '  API  ' user dedup
    expect(terms.filter((t) => t === 'Kubernetes')).toHaveLength(1)
  })

  it('general context with no user terms yields an empty set', () => {
    expect(assembleProtectedTerms('general', [])).toEqual([])
  })
})
