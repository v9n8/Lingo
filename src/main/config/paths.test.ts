import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest'
import { mkdirSync, mkdtempSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

// Point userData at a real temp dir so the path helpers run for real (no electron).
const state = vi.hoisted(() => ({ userData: '' }))
vi.mock('electron', () => ({ app: { getPath: () => state.userData } }))

import { configFilePath, lingoRootPath, resolveLingoPath } from './paths'

let root: string
beforeEach(() => {
  state.userData = mkdtempSync(join(tmpdir(), 'v9n8-lingo-'))
  root = lingoRootPath()
  mkdirSync(root, { recursive: true }) // resolver's realpath guard requires the root to exist
})
afterEach(() => rmSync(state.userData, { recursive: true, force: true }))

describe('lingoRootPath (FR-LS1)', () => {
  it('points at <userData>/.lingo', () => {
    expect(lingoRootPath()).toBe(join(state.userData, '.lingo'))
  })
})

describe('configFilePath (AC-001)', () => {
  it('lives under the .lingo root, not directly in userData', () => {
    expect(configFilePath()).toBe(join(state.userData, '.lingo', 'config.json'))
  })
})

describe('resolveLingoPath — valid paths (AC-062)', () => {
  it('resolves a plain file name inside the root', () => {
    expect(resolveLingoPath('session.json')).toBe(join(root, 'session.json'))
  })
  it('resolves a nested subdir path inside the root (leaf need not exist)', () => {
    expect(resolveLingoPath('reports/2026/r.json')).toBe(join(root, 'reports', '2026', 'r.json'))
  })
})

describe('resolveLingoPath — rejects escapes (AC-061, invariant 5)', () => {
  it('rejects parent traversal', () => {
    expect(() => resolveLingoPath('../config.json')).toThrow()
  })
  it('rejects an absolute path', () => {
    expect(() => resolveLingoPath('/etc/passwd')).toThrow()
  })
  it('rejects deep traversal that climbs out of the root', () => {
    expect(() => resolveLingoPath('a/../../b')).toThrow()
  })
  it('rejects a symlinked-ancestor escape', () => {
    const outside = mkdtempSync(join(tmpdir(), 'v9n8-outside-'))
    try {
      symlinkSync(outside, join(root, 'link'), 'dir')
    } catch {
      // Some platforms (e.g. Windows without privilege) forbid symlink creation;
      // skip the case without weakening the runtime guard (plan R2).
      rmSync(outside, { recursive: true, force: true })
      return
    }
    expect(() => resolveLingoPath('link/escape.json')).toThrow()
    rmSync(outside, { recursive: true, force: true })
  })
})
