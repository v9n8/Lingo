import { ipcMain } from 'electron'
import { IPC } from '@shared/ipc'
import type { Result, SettingsData } from '@shared/ipc'
import { isProvider } from '@shared/providers'
import { addKey, getSettings, removeKey, setActiveProvider } from '../services/settings'

function invalidProvider(): Result<SettingsData> {
  return { ok: false, error: { code: 'INVALID_PROVIDER', message: 'Unknown provider' } }
}

function invalidInput(message: string): Result<SettingsData> {
  return { ok: false, error: { code: 'INVALID_INPUT', message } }
}

export function registerSettingsIpc(): void {
  ipcMain.handle(IPC.settingsGet, (): Result<SettingsData> => getSettings())

  // Every arg is treated as hostile (invariant 3): provider membership, key is a
  // non-empty string, index is a non-negative integer.
  ipcMain.handle(IPC.settingsAddKey, (_e, provider: unknown, key: unknown): Result<SettingsData> => {
    if (!isProvider(provider)) return invalidProvider()
    if (typeof key !== 'string' || key.trim().length === 0) {
      return invalidInput('API key must be a non-empty string')
    }
    return addKey(provider, key.trim())
  })

  ipcMain.handle(IPC.settingsRemoveKey, (_e, provider: unknown, index: unknown): Result<SettingsData> => {
    if (!isProvider(provider)) return invalidProvider()
    if (typeof index !== 'number' || !Number.isInteger(index) || index < 0) {
      return invalidInput('Key index must be a non-negative integer')
    }
    return removeKey(provider, index)
  })

  ipcMain.handle(IPC.settingsSetActiveProvider, (_e, provider: unknown): Result<SettingsData> => {
    if (!isProvider(provider)) return invalidProvider()
    return setActiveProvider(provider)
  })
}
