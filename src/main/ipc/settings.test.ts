import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { Result, SettingsData } from '@shared/ipc'

// Capture each registered handler so we can invoke it directly.
const handlers = new Map<string, (...args: unknown[]) => unknown>()
vi.mock('electron', () => ({
  ipcMain: { handle: (channel: string, cb: (...a: unknown[]) => unknown) => handlers.set(channel, cb) },
  app: { getPath: () => '/tmp' },
}))

const ok: Result<SettingsData> = { ok: true, data: { activeProvider: 'gemini', providers: [] } }
const addKey = vi.fn(() => ok)
const removeKey = vi.fn(() => ok)
const setActiveProvider = vi.fn(() => ok)
vi.mock('../services/settings', () => ({
  getSettings: () => ok,
  addKey: (...a: unknown[]) => addKey(...(a as [])),
  removeKey: (...a: unknown[]) => removeKey(...(a as [])),
  setActiveProvider: (...a: unknown[]) => setActiveProvider(...(a as [])),
}))

import { registerSettingsIpc } from './settings'
import { IPC } from '@shared/ipc'

function invoke(channel: string, ...args: unknown[]): Result<SettingsData> {
  return handlers.get(channel)!(null, ...args) as Result<SettingsData>
}

beforeEach(() => {
  handlers.clear()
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
    invoke(IPC.settingsSetActiveProvider, 'claude')
    expect(setActiveProvider).toHaveBeenCalledWith('claude')
  })
})
