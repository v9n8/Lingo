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
  deleteModel: (provider, modelId) => ipcRenderer.invoke(IPC.settingsDeleteModel, provider, modelId),
  setDefaultModel: (provider, modelId) => ipcRenderer.invoke(IPC.settingsSetDefaultModel, provider, modelId),
  setDefaults: (context, tone) => ipcRenderer.invoke(IPC.settingsSetDefaults, context, tone),
  checkGrammar: (req) => ipcRenderer.invoke(IPC.grammarCheck, req),
  setConsent: (consent) => ipcRenderer.invoke(IPC.settingsSetConsent, consent),
  pickDocument: () => ipcRenderer.invoke(IPC.documentPick),
  translateDocument: (req) => ipcRenderer.invoke(IPC.documentTranslate, req),
  saveDocument: (req) => ipcRenderer.invoke(IPC.documentSave, req),
  getGlossary: () => ipcRenderer.invoke(IPC.glossaryGet),
  addGlossaryTerm: (term) => ipcRenderer.invoke(IPC.glossaryAdd, term),
  removeGlossaryTerm: (term) => ipcRenderer.invoke(IPC.glossaryRemove, term),
  translateImage: (req) => ipcRenderer.invoke(IPC.imageTranslate, req),
  setSelectionShortcut: (accel) => ipcRenderer.invoke(IPC.settingsSetShortcut, accel),
  setSelectionLangs: (from, to) => ipcRenderer.invoke(IPC.settingsSetSelectionLangs, from, to),
  listMeetingSessions: () => ipcRenderer.invoke(IPC.meetingSessionList),
  getMeetingSession: (sessionId) => ipcRenderer.invoke(IPC.meetingSessionGet, sessionId),
  renameMeetingSession: (sessionId, title) => ipcRenderer.invoke(IPC.meetingSessionRename, sessionId, title),
  pinMeetingSession: (sessionId, pinned) => ipcRenderer.invoke(IPC.meetingSessionPin, sessionId, pinned),
  endMeetingSession: (session) => ipcRenderer.invoke(IPC.meetingSessionEnd, session),
  exportMeetingReport: (req) => ipcRenderer.invoke(IPC.meetingReportExport, req),
}

contextBridge.exposeInMainWorld('api', api)
