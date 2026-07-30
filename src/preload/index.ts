import { contextBridge, ipcRenderer } from 'electron'
import { IPC } from '@shared/ipc'
import type { Api } from '@shared/ipc'

// Preload runs sandboxed (contextIsolation + sandbox on). It exposes a single,
// fixed `window.api` object — one named method per operation. It NEVER exposes
// ipcRenderer or a generic invoke(channel, ...) (security.md invariant 2).
const api: Api = {
  translate: (req) => ipcRenderer.invoke(IPC.translateRun, req),
  getSettings: () => ipcRenderer.invoke(IPC.settingsGet),
  addKey: (provider, key) => ipcRenderer.invoke(IPC.settingsAddKey, provider, key),
  removeKey: (provider, index) => ipcRenderer.invoke(IPC.settingsRemoveKey, provider, index),
  setActiveProvider: (provider) => ipcRenderer.invoke(IPC.settingsSetActiveProvider, provider),
  syncModels: (provider) => ipcRenderer.invoke(IPC.settingsSyncModels, provider),
  setModelEnabled: (provider, modelId, enabled) =>
    ipcRenderer.invoke(IPC.settingsSetModelEnabled, provider, modelId, enabled),
  setDefaultModel: (provider, modelId) => ipcRenderer.invoke(IPC.settingsSetDefaultModel, provider, modelId),
  setDefaults: (context, tone) => ipcRenderer.invoke(IPC.settingsSetDefaults, context, tone),
  checkGrammar: (req) => ipcRenderer.invoke(IPC.grammarCheck, req),
}

contextBridge.exposeInMainWorld('api', api)
