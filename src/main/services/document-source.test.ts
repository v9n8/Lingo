import { afterEach, beforeEach, describe, it, expect } from 'vitest'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { MAX_DOCUMENT_BYTES } from '@shared/ipc'
import { DocumentSourceError, isSupportedExt, readSource, registerSource } from './document-source'

let dir: string
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'v9n8-doc-'))
})
afterEach(() => rmSync(dir, { recursive: true, force: true }))

function write(name: string, content: string): string {
  const path = join(dir, name)
  writeFileSync(path, content, 'utf-8')
  return path
}

describe('document-source (trust boundary, invariant 5)', () => {
  it('registers a supported file and returns renderer-safe metadata (no path)', () => {
    const picked = registerSource(write('notes.md', '# Hi'))
    expect(picked).toMatchObject({ name: 'notes.md', ext: '.md' })
    expect(picked.token.length).toBeGreaterThan(0)
    expect(JSON.stringify(picked)).not.toContain(dir) // AC: no absolute path leaks
  })

  it('AC-067: rejects an unsupported extension at register time (no token minted)', () => {
    expect(() => registerSource(write('report.pdf', '%PDF'))).toThrow(DocumentSourceError)
  })

  it('reads back the content by token', () => {
    const picked = registerSource(write('a.txt', 'body text'))
    expect(readSource(picked.token)).toEqual({ text: 'body text', ext: '.txt' })
  })

  it('AC-072: an unknown/forged token is rejected as INVALID_TOKEN', () => {
    try {
      readSource('../etc/passwd')
      expect.unreachable('should have thrown')
    } catch (err) {
      expect(err).toBeInstanceOf(DocumentSourceError)
      if (err instanceof DocumentSourceError) expect(err.code).toBe('INVALID_TOKEN')
    }
  })

  it('rejects an oversized file (DoS guard)', () => {
    const big = 'a'.repeat(MAX_DOCUMENT_BYTES + 1)
    expect(() => registerSource(write('big.txt', big))).toThrow(DocumentSourceError)
  })

  it('isSupportedExt is case-insensitive and allowlist-bound', () => {
    expect(isSupportedExt('.MD')).toBe(true)
    expect(isSupportedExt('.txt')).toBe(true)
    expect(isSupportedExt('.docx')).toBe(false)
  })
})
