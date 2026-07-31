import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { ImageTranslateData, Result } from '@shared/ipc'

// Mock the preload bridge so the composable runs headless (no window.api).
const translateImage = vi.fn<(req: unknown) => Promise<Result<ImageTranslateData>>>()
vi.mock('@/lib/api', () => ({ api: { translateImage: (req: unknown) => translateImage(req) } }))

import { useImageTranslate } from './use-image-translate'
import type { ImageFileLike } from './use-image-translate'

function fakeFile(name: string, size = 10): ImageFileLike {
  return { name, size, arrayBuffer: async () => new ArrayBuffer(4) }
}

function ok(): Result<ImageTranslateData> {
  return { ok: true, data: { regions: [{ bbox: null, sourceText: 'a', translatedText: 'b' }], detectedLanguage: 'en' } }
}

const params = { from: 'auto', to: 'vi', context: 'general', tone: 'neutral', provider: 'gemini', model: 'gemini-flash-latest' } as const

beforeEach(() => {
  translateImage.mockReset()
})

describe('useImageTranslate — batch management (FR-B1)', () => {
  it('drops unsupported extensions and dedupes by name+size', () => {
    const b = useImageTranslate()
    b.add([fakeFile('a.png'), fakeFile('b.gif'), fakeFile('c.bmp'), fakeFile('a.png')])
    expect(b.items.value.map((i) => i.name)).toEqual(['a.png'])
  })

  it('accepts each supported extension and honors the soft batch cap', () => {
    const b = useImageTranslate()
    b.add([fakeFile('a.png'), fakeFile('b.jpg'), fakeFile('c.jpeg'), fakeFile('d.webp')])
    expect(b.items.value).toHaveLength(4)
    // Cap: adding 30 uniquely-named images stops at MAX_IMAGE_BATCH (20).
    const more = useImageTranslate()
    more.add(Array.from({ length: 30 }, (_, i) => fakeFile(`img${i}.png`)))
    expect(more.items.value).toHaveLength(20)
  })
})

describe('useImageTranslate — sequential run (AC-076)', () => {
  it('calls translateImage once per image, sequentially, and renders each result as it finishes', async () => {
    let active = 0
    let maxActive = 0
    translateImage.mockImplementation(async () => {
      active += 1
      maxActive = Math.max(maxActive, active)
      await Promise.resolve()
      active -= 1
      return ok()
    })
    const b = useImageTranslate()
    b.add([fakeFile('a.png'), fakeFile('b.png'), fakeFile('c.png')])
    await b.run(params)
    expect(translateImage).toHaveBeenCalledTimes(3)
    expect(maxActive).toBe(1) // never two in flight → sequential
    expect(b.items.value.every((i) => i.status === 'done')).toBe(true)
    expect(b.items.value[0].regions).toHaveLength(1)
  })
})

describe('useImageTranslate — per-image failure isolation (AC-080)', () => {
  it('marks the failed image with its own error and still completes the others', async () => {
    translateImage
      .mockResolvedValueOnce(ok())
      .mockResolvedValueOnce({ ok: false, error: { code: 'IMAGE_TRANSLATE_FAILED', message: 'x' } })
      .mockResolvedValueOnce(ok())
    const b = useImageTranslate()
    b.add([fakeFile('a.png'), fakeFile('b.png'), fakeFile('c.png')])
    await b.run(params)
    expect(translateImage).toHaveBeenCalledTimes(3)
    expect(b.items.value.map((i) => i.status)).toEqual(['done', 'error', 'done'])
    expect(b.items.value[1].error).toBeTruthy()
  })
})

describe('useImageTranslate — consent gate (AC-083)', () => {
  it('flags needsConsent and stops the batch when main returns CLOUD_CONSENT_REQUIRED', async () => {
    translateImage.mockResolvedValue({ ok: false, error: { code: 'CLOUD_CONSENT_REQUIRED', message: 'x' } })
    const b = useImageTranslate()
    b.add([fakeFile('a.png'), fakeFile('b.png')])
    await b.run(params)
    expect(b.needsConsent.value).toBe(true)
    expect(translateImage).toHaveBeenCalledTimes(1) // stopped after the first
    expect(b.items.value[1].status).toBe('pending')
  })

  it('a re-run after consent skips done images and retries the rest', async () => {
    translateImage.mockResolvedValue(ok())
    const b = useImageTranslate()
    b.add([fakeFile('a.png'), fakeFile('b.png')])
    await b.run(params)
    expect(translateImage).toHaveBeenCalledTimes(2)
    await b.run(params) // both already done → no new calls
    expect(translateImage).toHaveBeenCalledTimes(2)
  })
})
