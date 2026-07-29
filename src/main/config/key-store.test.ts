import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

// Point the store at a real temp file instead of userData (avoids electron).
let dir: string
let configPath: string
vi.mock('./paths', () => ({ configFilePath: () => configPath }))

import { addKey, getActiveProvider, getKeys, getMetadata, removeKeyAt, setActiveProvider } from './key-store'

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'v9n8-'))
  configPath = join(dir, 'config.json')
})
afterEach(() => rmSync(dir, { recursive: true, force: true }))

describe('key-store (AC-005, AC-010)', () => {
  it('first run defaults to gemini with empty arrays', () => {
    expect(getActiveProvider()).toBe('gemini')
    expect(getMetadata().providers.every((p) => p.keyCount === 0)).toBe(true)
  })

  it('AC-005: writes keys as an array and exposes metadata only (no values)', () => {
    addKey('gemini', 'secret-one')
    addKey('gemini', 'secret-two')

    const onDisk = JSON.parse(readFileSync(configPath, 'utf-8'))
    expect(onDisk.providers.gemini).toEqual(['secret-one', 'secret-two'])

    const meta = getMetadata()
    const gemini = meta.providers.find((p) => p.provider === 'gemini')
    expect(gemini?.keyCount).toBe(2)
    expect(gemini?.keys).toEqual([
      { index: 0, label: 'Key 1' },
      { index: 1, label: 'Key 2' },
    ])
  })

  it('AC-010: no serialized metadata contains a key value', () => {
    addKey('claude', 'sk-ant-topsecret')
    const serialized = JSON.stringify(getMetadata())
    expect(serialized).not.toContain('sk-ant-topsecret')
  })

  it('removeKeyAt drops the key at the given index', () => {
    addKey('openai', 'a')
    addKey('openai', 'b')
    removeKeyAt('openai', 0)
    expect(getKeys('openai')).toEqual(['b'])
  })

  it('setActiveProvider persists the active provider', () => {
    setActiveProvider('openai')
    expect(getActiveProvider()).toBe('openai')
  })

  it('discards a legacy { apiKey } config and starts clean (Q1)', () => {
    writeFileSync(configPath, JSON.stringify({ apiKey: 'legacy-key' }))
    expect(getActiveProvider()).toBe('gemini')
    expect(getKeys('gemini')).toEqual([])
    expect(JSON.stringify(getMetadata())).not.toContain('legacy-key')
  })
})
