import { ipcMain } from 'electron'
import { IPC } from '@shared/ipc'
import type { Result, SettingsData } from '@shared/ipc'
import { getSettings, setApiKey } from '../services/settings'

export function registerSettingsIpc(): void {
  ipcMain.handle(IPC.settingsGet, (): Result<SettingsData> => getSettings())

  ipcMain.handle(IPC.settingsSetApiKey, (_e, key: unknown): Result<SettingsData> => {
    if (typeof key !== 'string' || key.trim().length === 0) {
      return { ok: false, error: { code: 'INVALID_INPUT', message: 'API key must be a non-empty string' } }
    }
    return setApiKey(key.trim())
  })
}
