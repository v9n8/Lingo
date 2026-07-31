import { describe, it, expect, vi } from 'vitest'

// translate-image transitively imports key-store (electron app path); stub it.
vi.mock('electron', () => ({ app: { getPath: () => '/tmp' } }))

import { runImageTranslation } from './translate-image'
import type { ImageStorePort } from './translate-image'
import { ProviderError } from '../adapters/providers'
import type { ImageProviderResult, ImageTranslateCall, ModelInfo, TranslationProvider } from '../adapters/providers'
import type { ImageTranslateRequest } from '@shared/ipc'
import { MAX_IMAGE_BYTES } from '@shared/ipc'

// Minimal valid PNG header so detectImageFormat passes.
const PNG_BYTES = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x01])
const GIF_BYTES = Uint8Array.from([0x47, 0x49, 0x46, 0x38, 0x39, 0x61])

function makeReq(over: Partial<ImageTranslateRequest> = {}): ImageTranslateRequest {
  return {
    bytes: PNG_BYTES,
    ext: '.png',
    from: 'auto',
    to: 'vi',
    context: 'general',
    tone: 'neutral',
    provider: 'gemini',
    model: 'gemini-flash-latest',
    ...over,
  }
}

function fakeStore(over: Partial<ImageStorePort> = {}): ImageStorePort {
  return {
    getKeys: () => ['k0'],
    removeKeyAt: () => {},
    isModelAllowed: () => true,
    getConsent: () => true,
    ...over,
  }
}

// Echoes a single region back and records the call it received.
function echoProvider(): { provider: TranslationProvider; calls: ImageTranslateCall[] } {
  const calls: ImageTranslateCall[] = []
  const provider: TranslationProvider = {
    id: 'gemini',
    async translate() {
      return { translated: '', detectedLanguage: null }
    },
    async listModels(): Promise<ModelInfo[]> {
      return []
    },
    async checkGrammar() {
      return { correctedText: '', issues: [] }
    },
    async translateImage(call: ImageTranslateCall): Promise<ImageProviderResult> {
      calls.push(call)
      return { regions: [{ bbox: null, sourceText: 'hi', translatedText: 'chào' }], detectedLanguage: 'en' }
    },
  }
  return { provider, calls }
}

describe('runImageTranslation', () => {
  it('AC-083: no consent → CLOUD_CONSENT_REQUIRED without calling the provider', async () => {
    const { provider, calls } = echoProvider()
    const res = await runImageTranslation(makeReq(), provider, fakeStore({ getConsent: () => false }))
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.error.code).toBe('CLOUD_CONSENT_REQUIRED')
    expect(calls).toHaveLength(0)
  })

  it('AC-082: an empty buffer returns INVALID_INPUT without calling the provider', async () => {
    const { provider, calls } = echoProvider()
    const res = await runImageTranslation(makeReq({ bytes: new Uint8Array() }), provider, fakeStore())
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.error.code).toBe('INVALID_INPUT')
    expect(calls).toHaveLength(0)
  })

  it('AC-082: an oversized buffer returns INVALID_INPUT without calling the provider', async () => {
    const { provider, calls } = echoProvider()
    const big = new Uint8Array(MAX_IMAGE_BYTES + 1)
    big.set(PNG_BYTES) // valid header, but too large
    const res = await runImageTranslation(makeReq({ bytes: big }), provider, fakeStore())
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.error.code).toBe('INVALID_INPUT')
    expect(calls).toHaveLength(0)
  })

  it('AC-081: bytes not decodable to png/jpeg/webp → UNSUPPORTED_IMAGE_FORMAT, no provider call', async () => {
    const { provider, calls } = echoProvider()
    const res = await runImageTranslation(makeReq({ bytes: GIF_BYTES, ext: '.png' }), provider, fakeStore())
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.error.code).toBe('UNSUPPORTED_IMAGE_FORMAT')
    expect(calls).toHaveLength(0)
  })

  it('AC-081: an ext outside the allowlist → UNSUPPORTED_IMAGE_FORMAT even with valid bytes', async () => {
    const { provider, calls } = echoProvider()
    const res = await runImageTranslation(makeReq({ ext: '.gif' }), provider, fakeStore())
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.error.code).toBe('UNSUPPORTED_IMAGE_FORMAT')
    expect(calls).toHaveLength(0)
  })

  it('AC-038 parity: a disallowed model returns INVALID_INPUT before any provider call', async () => {
    const { provider, calls } = echoProvider()
    const res = await runImageTranslation(makeReq(), provider, fakeStore({ isModelAllowed: () => false }))
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.error.code).toBe('INVALID_INPUT')
    expect(calls).toHaveLength(0)
  })

  it('success: returns regions + detectedLanguage and sends the true MIME (base64 at the boundary)', async () => {
    const { provider, calls } = echoProvider()
    const res = await runImageTranslation(makeReq(), provider, fakeStore())
    expect(res.ok).toBe(true)
    if (res.ok) {
      expect(res.data.regions).toEqual([{ bbox: null, sourceText: 'hi', translatedText: 'chào' }])
      expect(res.data.detectedLanguage).toBe('en')
    }
    expect(calls[0].mimeType).toBe('image/png')
    expect(calls[0].imageBase64).toBe(Buffer.from(PNG_BYTES).toString('base64'))
  })

  it('AC-080: an unexpected provider throw maps to IMAGE_TRANSLATE_FAILED', async () => {
    const provider: TranslationProvider = {
      ...echoProvider().provider,
      async translateImage(): Promise<ImageProviderResult> {
        throw new Error('boom')
      },
    }
    const res = await runImageTranslation(makeReq(), provider, fakeStore())
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.error.code).toBe('IMAGE_TRANSLATE_FAILED')
  })

  it('no keys configured returns MISSING_API_KEY', async () => {
    const { provider } = echoProvider()
    const res = await runImageTranslation(makeReq(), provider, fakeStore({ getKeys: () => [] }))
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.error.code).toBe('MISSING_API_KEY')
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
      ...echoProvider().provider,
      async translateImage(): Promise<ImageProviderResult> {
        throw new ProviderError('permanent', '401')
      },
    }
    const res = await runImageTranslation(makeReq(), provider, store)
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.error.code).toBe('ALL_KEYS_EXHAUSTED')
  })
})
