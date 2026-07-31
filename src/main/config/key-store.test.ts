import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

// Point the store at a real temp file instead of userData (avoids electron).
let dir: string
let configPath: string
vi.mock('./paths', () => ({ configFilePath: () => configPath }))

import {
  addKey,
  getActiveProvider,
  getConsent,
  getDefaultModel,
  getDefaults,
  getKeys,
  getMetadata,
  getModels,
  getPreferredModel,
  getSelectionLangs,
  getSelectionShortcut,
  isModelAllowed,
  removeKeyAt,
  removeModel,
  setActiveProvider,
  setConsent,
  setDefaultModel,
  setDefaults,
  setModelEnabled,
  setModels,
  setSelectionLangs,
  setSelectionShortcut,
} from './key-store'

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
    addKey('openai', 'sk-openai-topsecret')
    const serialized = JSON.stringify(getMetadata())
    expect(serialized).not.toContain('sk-openai-topsecret')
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

describe('key-store — model sync & defaults (AC-033/034/035/043/044/AC-038)', () => {
  it('AC-043: a pre-Epic-J config (no model fields) loads with empty models + safe defaults', () => {
    writeFileSync(configPath, JSON.stringify({ activeProvider: 'openai', providers: { gemini: ['k'], openai: [] } }))
    expect(getModels('gemini')).toEqual([])
    expect(getDefaultModel('gemini')).toBeNull()
    expect(getDefaults()).toEqual({ context: 'general', tone: 'neutral' })
  })

  it('AC-033: setModels persists metadata; new models default enabled', () => {
    setModels('gemini', [{ id: 'a', displayName: 'A' }, { id: 'b', displayName: 'B' }])
    expect(getModels('gemini').map((m) => ({ id: m.id, enabled: m.enabled }))).toEqual([
      { id: 'a', enabled: true },
      { id: 'b', enabled: true },
    ])
  })

  it('re-sync preserves prior enabled flags by id and drops removed models', () => {
    setModels('gemini', [{ id: 'a', displayName: 'A' }, { id: 'b', displayName: 'B' }])
    setModelEnabled('gemini', 'b', false)
    setModels('gemini', [{ id: 'b', displayName: 'B2' }, { id: 'c', displayName: 'C' }])
    const models = getModels('gemini')
    expect(models.map((m) => m.id)).toEqual(['b', 'c']) // 'a' dropped
    expect(models.find((m) => m.id === 'b')?.enabled).toBe(false) // flag preserved
    expect(models.find((m) => m.id === 'c')?.enabled).toBe(true) // new default-enabled
  })

  it('AC-034: setDefaultModel persists and getMetadata exposes it per provider', () => {
    setModels('openai', [{ id: 'gpt-x', displayName: 'GPT X' }])
    setDefaultModel('openai', 'gpt-x')
    const openai = getMetadata().providers.find((p) => p.provider === 'openai')
    expect(openai?.defaultModel).toBe('gpt-x')
  })

  it('resets defaultModel when the model disappears or is disabled on re-sync', () => {
    setModels('openai', [{ id: 'gpt-x', displayName: 'GPT X' }])
    setDefaultModel('openai', 'gpt-x')
    setModels('openai', [{ id: 'gpt-y', displayName: 'GPT Y' }]) // gpt-x gone
    expect(getDefaultModel('openai')).toBeNull()
  })

  it('AC-035: setDefaults persists context and tone', () => {
    setDefaults('it', 'polite')
    expect(getDefaults()).toEqual({ context: 'it', tone: 'polite' })
    expect(getMetadata().defaultContext).toBe('it')
    expect(getMetadata().defaultTone).toBe('polite')
  })

  it('AC-038: isModelAllowed rejects unknown/`../` models and only accepts the enabled set', () => {
    // Unsynced provider: only the DEFAULT_MODELS fallback is accepted (DJ6).
    expect(isModelAllowed('gemini', 'gemini-flash-latest')).toBe(true)
    expect(isModelAllowed('gemini', '../evil')).toBe(false)
    expect(isModelAllowed('gemini', 'anything-else')).toBe(false)

    // After sync, only enabled synced ids are accepted.
    setModels('gemini', [{ id: 'a', displayName: 'A' }, { id: 'b', displayName: 'B' }])
    setModelEnabled('gemini', 'b', false)
    expect(isModelAllowed('gemini', 'a')).toBe(true)
    expect(isModelAllowed('gemini', 'b')).toBe(false) // disabled
    expect(isModelAllowed('gemini', 'gemini-flash-latest')).toBe(false) // not the fallback anymore
  })

  it('AC-040: serialized metadata never contains a key value alongside models', () => {
    addKey('gemini', 'sk-supersecret')
    setModels('gemini', [{ id: 'a', displayName: 'A' }])
    expect(JSON.stringify(getMetadata())).not.toContain('sk-supersecret')
  })
})

describe('key-store — delete model & tombstone (AC-006/007/008)', () => {
  it('AC-006: removeModel drops the model from the synced set', () => {
    setModels('gemini', [{ id: 'a', displayName: 'A' }, { id: 'b', displayName: 'B' }])
    removeModel('gemini', 'a')
    expect(getModels('gemini').map((m) => m.id)).toEqual(['b'])
  })

  it('AC-007: deleting the default model clears defaultModel', () => {
    setModels('openai', [{ id: 'gpt-x', displayName: 'GPT X' }])
    setDefaultModel('openai', 'gpt-x')
    removeModel('openai', 'gpt-x')
    expect(getDefaultModel('openai')).toBeNull()
  })

  it('AC-008: a tombstoned model is not re-added on the next setModels', () => {
    setModels('gemini', [{ id: 'a', displayName: 'A' }, { id: 'b', displayName: 'B' }])
    removeModel('gemini', 'a')
    setModels('gemini', [{ id: 'a', displayName: 'A' }, { id: 'b', displayName: 'B' }])
    expect(getModels('gemini').map((m) => m.id)).toEqual(['b'])
  })

  it('records the tombstone once (dedup) even when removeModel runs twice', () => {
    setModels('gemini', [{ id: 'a', displayName: 'A' }])
    removeModel('gemini', 'a')
    removeModel('gemini', 'a') // second call after it is already gone
    const onDisk = JSON.parse(readFileSync(configPath, 'utf-8'))
    expect(onDisk.deletedModels.gemini).toEqual(['a'])
  })

  it('a legacy config (no deletedModels field) loads with empty tombstones', () => {
    writeFileSync(configPath, JSON.stringify({ providers: { gemini: [], openai: [] } }))
    setModels('gemini', [{ id: 'a', displayName: 'A' }])
    expect(getModels('gemini').map((m) => m.id)).toEqual(['a']) // nothing tombstoned → added
  })
})

describe('cloud-data consent (AC-071, D8)', () => {
  it('defaults to false on first run', () => {
    expect(getConsent()).toBe(false)
    expect(getMetadata().consentCloud).toBe(false)
  })

  it('AC-071: a legacy config (no consent field) reads as false, not an error', () => {
    writeFileSync(configPath, JSON.stringify({ activeProvider: 'gemini', providers: { gemini: [], openai: [] } }))
    expect(getConsent()).toBe(false)
  })

  it('setConsent persists as a non-secret boolean field and surfaces in metadata', () => {
    setConsent(true)
    expect(getConsent()).toBe(true)
    expect(getMetadata().consentCloud).toBe(true)
    const onDisk = JSON.parse(readFileSync(configPath, 'utf-8'))
    expect(onDisk.consentCloud).toBe(true)
  })

  it('a non-boolean consent value in a hand-edited file is coerced to false', () => {
    writeFileSync(configPath, JSON.stringify({ providers: { gemini: [], openai: [] }, consentCloud: 'yes' }))
    expect(getConsent()).toBe(false)
  })
})

describe('quick-translate settings (Epic H, H3)', () => {
  it('first run defaults to Control+Shift+T / auto→vi and surfaces them in metadata', () => {
    expect(getSelectionShortcut()).toBe('Control+Shift+T')
    expect(getSelectionLangs()).toEqual({ from: 'auto', to: 'vi' })
    const meta = getMetadata()
    expect(meta.selectionShortcut).toBe('Control+Shift+T')
    expect(meta.selectionFrom).toBe('auto')
    expect(meta.selectionTo).toBe('vi')
  })

  it('AC-086: setSelectionShortcut persists the accelerator', () => {
    setSelectionShortcut('Alt+Shift+D')
    expect(getSelectionShortcut()).toBe('Alt+Shift+D')
    const onDisk = JSON.parse(readFileSync(configPath, 'utf-8'))
    expect(onDisk.selectionShortcut).toBe('Alt+Shift+D')
  })

  it('setSelectionLangs persists a known language pair', () => {
    setSelectionLangs('en', 'ja')
    expect(getSelectionLangs()).toEqual({ from: 'en', to: 'ja' })
  })

  it('a pre-Epic-H config (no selection fields) loads with safe defaults, not an error', () => {
    writeFileSync(configPath, JSON.stringify({ activeProvider: 'gemini', providers: { gemini: [], openai: [] } }))
    expect(getSelectionShortcut()).toBe('Control+Shift+T')
    expect(getSelectionLangs()).toEqual({ from: 'auto', to: 'vi' })
  })

  it('an unknown language in a hand-edited file falls back to the default', () => {
    writeFileSync(
      configPath,
      JSON.stringify({ providers: { gemini: [], openai: [] }, selectionFrom: 'klingon', selectionTo: 42 }),
    )
    expect(getSelectionLangs()).toEqual({ from: 'auto', to: 'vi' })
  })

  it('getPreferredModel: falls back to DEFAULT_MODELS when unsynced, then to the saved default', () => {
    expect(getPreferredModel('gemini')).toBe('gemini-flash-latest')
    setModels('gemini', [{ id: 'a', displayName: 'A' }, { id: 'b', displayName: 'B' }])
    setDefaultModel('gemini', 'b')
    expect(getPreferredModel('gemini')).toBe('b')
    // Saved default disabled → first enabled wins, never a disallowed model.
    setModelEnabled('gemini', 'b', false)
    expect(getPreferredModel('gemini')).toBe('a')
    expect(isModelAllowed('gemini', getPreferredModel('gemini'))).toBe(true)
  })
})
