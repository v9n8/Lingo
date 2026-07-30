import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest'
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

// Real temp userData so ensure/read/write hit a real filesystem (no electron).
const state = vi.hoisted(() => ({ userData: '' }))
vi.mock('electron', () => ({ app: { getPath: () => state.userData } }))

import { ensureLingoRoot, readLingoJson, writeLingoJson } from './lingo-store'
import { lingoRootPath } from './paths'

let root: string
beforeEach(() => {
  state.userData = mkdtempSync(join(tmpdir(), 'v9n8-lingo-'))
  root = lingoRootPath()
})
afterEach(() => rmSync(state.userData, { recursive: true, force: true }))

describe('ensureLingoRoot (AC-059/AC-060)', () => {
  it('AC-059: first run creates <userData>/.lingo', () => {
    expect(existsSync(root)).toBe(false)
    ensureLingoRoot()
    expect(existsSync(root)).toBe(true)
  })

  it('AC-060: idempotent — re-ensure preserves existing content', () => {
    ensureLingoRoot()
    writeLingoJson('keep.json', { a: 1 })
    ensureLingoRoot() // simulate a relaunch
    expect(readLingoJson('keep.json')).toEqual({ a: 1 })
  })
})

describe('read/write JSON through the resolver (AC-063)', () => {
  beforeEach(() => ensureLingoRoot())

  it('AC-063: round-trips an object write→read', () => {
    const obj = { title: 'r', items: [1, 2, 3], nested: { ok: true } }
    writeLingoJson('report.json', obj)
    expect(readLingoJson('report.json')).toEqual(obj)
  })

  it('creates confined parent dirs and round-trips in a subdir', () => {
    writeLingoJson('sessions/s1.json', { id: 's1' })
    expect(existsSync(join(root, 'sessions', 's1.json'))).toBe(true)
    expect(readLingoJson('sessions/s1.json')).toEqual({ id: 's1' })
  })

  it('rejects a traversal path on write (invariant 5)', () => {
    expect(() => writeLingoJson('../escape.json', { x: 1 })).toThrow()
  })
})

describe('secret separation (AC-064, invariant 4)', () => {
  it('never creates or touches config.json / the API key', () => {
    ensureLingoRoot()
    writeLingoJson('data.json', { note: 'non-secret' })
    // The key lives in config.json (key-store), never under .lingo.
    expect(existsSync(join(state.userData, 'config.json'))).toBe(false)
    expect(existsSync(join(root, 'config.json'))).toBe(false)
  })
})
