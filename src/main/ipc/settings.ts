import { ipcMain } from 'electron'
import { IPC } from '@shared/ipc'
import type { Result, SettingsData } from '@shared/ipc'
import { isContextId, isProvider, isToneId } from '@shared/providers'
import { isKnownLanguage } from '@shared/types'
import {
  addKey,
  deleteModel,
  getSettings,
  removeKey,
  setActiveProvider,
  setConsent,
  setDefaultModel,
  setDefaults,
  setModelEnabled,
  setSelectionLangs,
  setSelectionShortcut,
  syncModels,
} from '../services/settings'
import { isValidAccelerator, reregister } from '../shortcut'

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

  ipcMain.handle(IPC.settingsSyncModels, (_e, provider: unknown): Promise<Result<SettingsData>> | Result<SettingsData> => {
    if (!isProvider(provider)) return invalidProvider()
    return syncModels(provider)
  })

  // Shape only here (invariant 3); model membership is re-checked in the service.
  ipcMain.handle(
    IPC.settingsSetModelEnabled,
    (_e, provider: unknown, modelId: unknown, enabled: unknown): Result<SettingsData> => {
      if (!isProvider(provider)) return invalidProvider()
      if (typeof modelId !== 'string' || modelId.length === 0) return invalidInput('modelId must be a non-empty string')
      if (typeof enabled !== 'boolean') return invalidInput('enabled must be a boolean')
      return setModelEnabled(provider, modelId, enabled)
    },
  )

  // Shape only here (invariant 3); model membership is re-checked in the service.
  ipcMain.handle(IPC.settingsDeleteModel, (_e, provider: unknown, modelId: unknown): Result<SettingsData> => {
    if (!isProvider(provider)) return invalidProvider()
    if (typeof modelId !== 'string' || modelId.length === 0) return invalidInput('modelId must be a non-empty string')
    return deleteModel(provider, modelId)
  })

  ipcMain.handle(IPC.settingsSetDefaultModel, (_e, provider: unknown, modelId: unknown): Result<SettingsData> => {
    if (!isProvider(provider)) return invalidProvider()
    if (typeof modelId !== 'string' || modelId.length === 0) return invalidInput('modelId must be a non-empty string')
    return setDefaultModel(provider, modelId)
  })

  ipcMain.handle(IPC.settingsSetDefaults, (_e, context: unknown, tone: unknown): Result<SettingsData> => {
    if (!isContextId(context)) return invalidInput('Unknown context')
    if (!isToneId(tone)) return invalidInput('Unknown tone')
    return setDefaults(context, tone)
  })

  // Consent is strictly a boolean (invariant 3); a non-secret app setting (D8).
  ipcMain.handle(IPC.settingsSetConsent, (_e, consent: unknown): Result<SettingsData> => {
    if (typeof consent !== 'boolean') return invalidInput('consent must be a boolean')
    return setConsent(consent)
  })

  // Accelerator is untrusted renderer input (invariant 3, AC-086): reject unless
  // it matches the strict allowlist AND globalShortcut.register succeeds. On
  // failure the old binding is kept and nothing is persisted.
  ipcMain.handle(IPC.settingsSetShortcut, (_e, accel: unknown): Result<SettingsData> => {
    if (typeof accel !== 'string' || !isValidAccelerator(accel)) return invalidInput('Invalid shortcut')
    if (!reregister(accel)) return invalidInput('Shortcut is invalid or already in use')
    return setSelectionShortcut(accel)
  })

  // Language codes are validated against the frozen list (invariant 3).
  ipcMain.handle(IPC.settingsSetSelectionLangs, (_e, from: unknown, to: unknown): Result<SettingsData> => {
    if (!isKnownLanguage(from)) return invalidInput('Unknown source language')
    if (!isKnownLanguage(to)) return invalidInput('Unknown target language')
    return setSelectionLangs(from, to)
  })
}
