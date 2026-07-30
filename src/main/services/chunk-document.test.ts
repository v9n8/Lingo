import { describe, it, expect } from 'vitest'
import { MAX_TRANSLATE_TEXT } from '@shared/ipc'
import { chunkDocument, rejoinDocument } from './chunk-document'

describe('chunkDocument (OQ-C1 — paragraph-packed)', () => {
  it('keeps a small document as a single chunk', () => {
    const text = 'Hello world.\n\nSecond paragraph.'
    expect(chunkDocument(text)).toEqual([text])
  })

  it('packs whole blocks and never exceeds MAX_TRANSLATE_TEXT per chunk', () => {
    const block = 'x'.repeat(2000)
    const text = [block, block, block].join('\n\n') // 3 blocks + separators
    const chunks = chunkDocument(text)
    expect(chunks.length).toBeGreaterThan(1)
    for (const c of chunks) expect(c.length).toBeLessThanOrEqual(MAX_TRANSLATE_TEXT)
  })

  it('hard-splits a single block larger than the limit', () => {
    const huge = 'a'.repeat(MAX_TRANSLATE_TEXT + 1500)
    const chunks = chunkDocument(huge)
    expect(chunks.length).toBeGreaterThan(1)
    for (const c of chunks) expect(c.length).toBeLessThanOrEqual(MAX_TRANSLATE_TEXT)
  })
})

describe('rejoinDocument (FR-C2 — preserve original separators)', () => {
  it('round-trips the exact text when translation is identity', () => {
    const text = '# Heading\n\n- item one\n- item two\n\nA closing paragraph.'
    const chunks = chunkDocument(text)
    expect(rejoinDocument(chunks, text)).toBe(text)
  })

  it('restores blank-line boundaries dropped between packed chunks', () => {
    const block = 'y'.repeat(3000)
    const text = [block, block].join('\n\n')
    const chunks = chunkDocument(text)
    // Identity translation must reconstruct the original separator between chunks.
    expect(rejoinDocument(chunks, text)).toBe(text)
  })

  it('preserves multi-blank-line separators verbatim', () => {
    const text = 'one\n\n\n\ntwo'
    expect(rejoinDocument(chunkDocument(text), text)).toBe(text)
  })
})
