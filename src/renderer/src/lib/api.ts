import type {
  DocumentSaveRequest,
  DocumentTranslateRequest,
  GrammarRequest,
  ImageTranslateRequest,
  MeetingSession,
  ReportExportRequest,
  TranslateRequest,
} from '@shared/ipc'
import type { ContextId, Provider, ToneId } from '@shared/providers'

// Thin wrappers over the preload bridge. Views/composables/stores depend on
// THESE, never on window.api directly, and never on fetch/ipcRenderer.
export const api = {
  translate: (req: TranslateRequest) => window.api.translate(req),
  getSettings: () => window.api.getSettings(),
  addKey: (provider: Provider, key: string) => window.api.addKey(provider, key),
  removeKey: (provider: Provider, index: number) => window.api.removeKey(provider, index),
  setActiveProvider: (provider: Provider) => window.api.setActiveProvider(provider),
  syncModels: (provider: Provider) => window.api.syncModels(provider),
  setModelEnabled: (provider: Provider, modelId: string, enabled: boolean) =>
    window.api.setModelEnabled(provider, modelId, enabled),
  deleteModel: (provider: Provider, modelId: string) => window.api.deleteModel(provider, modelId),
  setDefaultModel: (provider: Provider, modelId: string) => window.api.setDefaultModel(provider, modelId),
  setDefaults: (context: ContextId, tone: ToneId) => window.api.setDefaults(context, tone),
  checkGrammar: (req: GrammarRequest) => window.api.checkGrammar(req),
  setConsent: (consent: boolean) => window.api.setConsent(consent),
  pickDocument: () => window.api.pickDocument(),
  translateDocument: (req: DocumentTranslateRequest) => window.api.translateDocument(req),
  saveDocument: (req: DocumentSaveRequest) => window.api.saveDocument(req),
  getGlossary: () => window.api.getGlossary(),
  addGlossaryTerm: (term: string) => window.api.addGlossaryTerm(term),
  removeGlossaryTerm: (term: string) => window.api.removeGlossaryTerm(term),
  translateImage: (req: ImageTranslateRequest) => window.api.translateImage(req),
  setSelectionShortcut: (accel: string) => window.api.setSelectionShortcut(accel),
  setSelectionLangs: (from: string, to: string) => window.api.setSelectionLangs(from, to),
  listMeetingSessions: () => window.api.listMeetingSessions(),
  getMeetingSession: (sessionId: string) => window.api.getMeetingSession(sessionId),
  renameMeetingSession: (sessionId: string, title: string) => window.api.renameMeetingSession(sessionId, title),
  pinMeetingSession: (sessionId: string, pinned: boolean) => window.api.pinMeetingSession(sessionId, pinned),
  endMeetingSession: (session: MeetingSession) => window.api.endMeetingSession(session),
  exportMeetingReport: (req: ReportExportRequest) => window.api.exportMeetingReport(req),
}
