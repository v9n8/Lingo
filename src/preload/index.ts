import { contextBridge, ipcRenderer } from 'electron'
import { IPC } from '@shared/ipc'
import type { Api } from '@shared/ipc'

// Preload runs sandboxed (contextIsolation + sandbox on). It exposes a single,
// fixed `window.api` object — one named method per operation. It NEVER exposes
// ipcRenderer or a generic invoke(channel, ...) (security.md invariant 2).
const api: Api = {
  translate: (req) => ipcRenderer.invoke(IPC.translateRun, req),
  getSettings: () => ipcRenderer.invoke(IPC.settingsGet),
  setApiKey: (key) => ipcRenderer.invoke(IPC.settingsSetApiKey, key),
}

contextBridge.exposeInMainWorld('api', api)
