import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { Result, SettingsData } from '@shared/ipc'

// Capture each registered handler so we can invoke it directly.
const handlers = new Map<string, (...args: unknown[]) => unknown>()
vi.mock('electron', () => ({
  ipcMain: { handle: (channel: string, cb: (...a: unknown[]) => unknown) => handlers.set(channel, cb) },
  app: { getPath: () => '/tmp' },
}))

const ok: Result<SettingsData> = {
  ok: true,
  data: {
    activeProvider: 'gemini',
    providers: [],
    defaultContext: 'general',
    defaultTone: 'neutral',
    consentCloud: false,
    selectionShortcut: 'Control+Shift+T',
    selectionFrom: 'auto',
    selectionTo: 'vi',
  },
}
const addKey = vi.fn(() => ok)
const removeKey = vi.fn(() => ok)
const setActiveProvider = vi.fn(() => ok)
const syncModels = vi.fn(() => Promise.resolve(ok))
const setModelEnabled = vi.fn(() => ok)
const deleteModel = vi.fn(() => ok)
const setDefaultModel = vi.fn(() => ok)
const setDefaults = vi.fn(() => ok)
const setConsent = vi.fn(() => ok)
const setSelectionShortcut = vi.fn(() => ok)
const setSelectionLangs = vi.fn(() => ok)
vi.mock('../services/settings', () => ({
  getSettings: () => ok,
  addKey: (...a: unknown[]) => addKey(...(a as [])),
  removeKey: (...a: unknown[]) => removeKey(...(a as [])),
  setActiveProvider: (...a: unknown[]) => setActiveProvider(...(a as [])),
  syncModels: (...a: unknown[]) => syncModels(...(a as [])),
  setModelEnabled: (...a: unknown[]) => setModelEnabled(...(a as [])),
  deleteModel: (...a: unknown[]) => deleteModel(...(a as [])),
  setDefaultModel: (...a: unknown[]) => setDefaultModel(...(a as [])),
  setDefaults: (...a: unknown[]) => setDefaults(...(a as [])),
  setConsent: (...a: unknown[]) => setConsent(...(a as [])),
  setSelectionShortcut: (...a: unknown[]) => setSelectionShortcut(...(a as [])),
  setSelectionLangs: (...a: unknown[]) => setSelectionLangs(...(a as [])),
}))

// Isolate the IPC layer from the real globalShortcut. `reregister` succeeds
// unless the accelerator is in `takenAccels` (simulates an OS-taken combo).
const takenAccels = new Set<string>()
const reregister = vi.fn((accel: string) => !takenAccels.has(accel))
vi.mock('../shortcut', () => ({
  isValidAccelerator: (accel: string) => /^(?:(?:Control|Ctrl|Alt|Shift|Command|Cmd|Meta|Super)\+)+[A-Za-z0-9]$/.test(accel),
  reregister: (...a: unknown[]) => reregister(...(a as [string])),
}))

import { registerSettingsIpc } from './settings'
import { IPC } from '@shared/ipc'

function invoke(channel: string, ...args: unknown[]): Result<SettingsData> {
  return handlers.get(channel)!(null, ...args) as Result<SettingsData>
}

beforeEach(() => {
  handlers.clear()
  takenAccels.clear()
  vi.clearAllMocks()
  registerSettingsIpc()
})

describe('settings IPC validation (invariant 3)', () => {
  it('rejects an unknown provider with INVALID_PROVIDER and does not delegate', () => {
    const res = invoke(IPC.settingsAddKey, 'deepl', 'k')
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.error.code).toBe('INVALID_PROVIDER')
    expect(addKey).not.toHaveBeenCalled()
  })

  it('rejects an empty key with INVALID_INPUT', () => {
    const res = invoke(IPC.settingsAddKey, 'gemini', '   ')
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.error.code).toBe('INVALID_INPUT')
    expect(addKey).not.toHaveBeenCalled()
  })

  it('trims and delegates a valid add-key', () => {
    invoke(IPC.settingsAddKey, 'gemini', '  secret  ')
    expect(addKey).toHaveBeenCalledWith('gemini', 'secret')
  })

  it('rejects a non-integer key index', () => {
    expect(invoke(IPC.settingsRemoveKey, 'gemini', 1.5).ok).toBe(false)
    expect(invoke(IPC.settingsRemoveKey, 'gemini', -1).ok).toBe(false)
    expect(invoke(IPC.settingsRemoveKey, 'gemini', 'x').ok).toBe(false)
    expect(removeKey).not.toHaveBeenCalled()
  })

  it('delegates a valid remove-key and set-active-provider', () => {
    invoke(IPC.settingsRemoveKey, 'openai', 0)
    expect(removeKey).toHaveBeenCalledWith('openai', 0)
    invoke(IPC.settingsSetActiveProvider, 'openai')
    expect(setActiveProvider).toHaveBeenCalledWith('openai')
  })

  it('sync-models rejects an unknown provider and delegates a valid one', () => {
    expect(invoke(IPC.settingsSyncModels, 'deepl').ok).toBe(false)
    expect(syncModels).not.toHaveBeenCalled()
    invoke(IPC.settingsSyncModels, 'gemini')
    expect(syncModels).toHaveBeenCalledWith('gemini')
  })

  it('set-model-enabled validates provider, non-empty modelId, and boolean enabled', () => {
    expect(invoke(IPC.settingsSetModelEnabled, 'deepl', 'm', true).ok).toBe(false)
    expect(invoke(IPC.settingsSetModelEnabled, 'gemini', '', true).ok).toBe(false)
    expect(invoke(IPC.settingsSetModelEnabled, 'gemini', 'm', 'yes').ok).toBe(false)
    expect(setModelEnabled).not.toHaveBeenCalled()
    invoke(IPC.settingsSetModelEnabled, 'gemini', 'gemini-flash-latest', false)
    expect(setModelEnabled).toHaveBeenCalledWith('gemini', 'gemini-flash-latest', false)
  })

  it('AC-009: delete-model validates provider + non-empty modelId, then delegates', () => {
    expect(invoke(IPC.settingsDeleteModel, 'deepl', 'm').ok).toBe(false)
    expect(invoke(IPC.settingsDeleteModel, 'gemini', '').ok).toBe(false)
    expect(invoke(IPC.settingsDeleteModel, 'gemini', 42).ok).toBe(false)
    expect(deleteModel).not.toHaveBeenCalled()
    invoke(IPC.settingsDeleteModel, 'gemini', 'gemini-flash-latest')
    expect(deleteModel).toHaveBeenCalledWith('gemini', 'gemini-flash-latest')
  })

  it('set-default-model requires a non-empty modelId', () => {
    expect(invoke(IPC.settingsSetDefaultModel, 'gemini', '').ok).toBe(false)
    expect(setDefaultModel).not.toHaveBeenCalled()
    invoke(IPC.settingsSetDefaultModel, 'openai', 'gpt-4o-mini')
    expect(setDefaultModel).toHaveBeenCalledWith('openai', 'gpt-4o-mini')
  })

  it('set-defaults rejects unknown context/tone and delegates valid values', () => {
    expect(invoke(IPC.settingsSetDefaults, 'legal', 'neutral').ok).toBe(false)
    expect(invoke(IPC.settingsSetDefaults, 'general', 'sarcastic').ok).toBe(false)
    expect(setDefaults).not.toHaveBeenCalled()
    invoke(IPC.settingsSetDefaults, 'it', 'polite')
    expect(setDefaults).toHaveBeenCalledWith('it', 'polite')
  })

  it('set-consent rejects a non-boolean and delegates a boolean (AC-071)', () => {
    expect(invoke(IPC.settingsSetConsent, 'yes').ok).toBe(false)
    expect(invoke(IPC.settingsSetConsent, 1).ok).toBe(false)
    expect(setConsent).not.toHaveBeenCalled()
    invoke(IPC.settingsSetConsent, true)
    expect(setConsent).toHaveBeenCalledWith(true)
  })

  it('AC-086: set-shortcut rejects a malformed accelerator without reregistering or persisting', () => {
    const res = invoke(IPC.settingsSetShortcut, 'nonsense')
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.error.code).toBe('INVALID_INPUT')
    expect(reregister).not.toHaveBeenCalled()
    expect(setSelectionShortcut).not.toHaveBeenCalled()
  })

  it('AC-086: set-shortcut keeps the old binding and does not persist when the combo is taken', () => {
    takenAccels.add('Control+Shift+T')
    const res = invoke(IPC.settingsSetShortcut, 'Control+Shift+T')
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.error.code).toBe('INVALID_INPUT')
    expect(reregister).toHaveBeenCalledWith('Control+Shift+T')
    expect(setSelectionShortcut).not.toHaveBeenCalled()
  })

  it('AC-086: set-shortcut reregisters then persists a valid, free accelerator', () => {
    invoke(IPC.settingsSetShortcut, 'Alt+Shift+D')
    expect(reregister).toHaveBeenCalledWith('Alt+Shift+D')
    expect(setSelectionShortcut).toHaveBeenCalledWith('Alt+Shift+D')
  })

  it('set-selection-langs rejects unknown codes and delegates a valid pair', () => {
    expect(invoke(IPC.settingsSetSelectionLangs, 'klingon', 'vi').ok).toBe(false)
    expect(invoke(IPC.settingsSetSelectionLangs, 'auto', 42).ok).toBe(false)
    expect(setSelectionLangs).not.toHaveBeenCalled()
    invoke(IPC.settingsSetSelectionLangs, 'auto', 'vi')
    expect(setSelectionLangs).toHaveBeenCalledWith('auto', 'vi')
  })
})
