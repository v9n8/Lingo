// IPC contract — the single source of truth shared by main and renderer.
// A channel name + its request/response types IS the contract. See
// .claude/rules/architecture.md and skills/ipc-contract-design.

import type { ContextId, Provider, ToneId } from './providers'

export const IPC = {
  translateRun: 'translate:run',
  settingsGet: 'settings:get',
  settingsAddKey: 'settings:add-key',
  settingsRemoveKey: 'settings:remove-key',
  settingsSetActiveProvider: 'settings:set-active-provider', // = default provider (FR-J5)
  settingsSyncModels: 'settings:sync-models', // FR-J1/J10/J11
  settingsSetModelEnabled: 'settings:set-model-enabled', // FR-J2
  settingsDeleteModel: 'settings:delete-model', // FR-7 — permanently delete a synced model (tombstoned)
  settingsSetDefaultModel: 'settings:set-default-model', // FR-J3
  settingsSetDefaults: 'settings:set-defaults', // FR-J4 (context + tone)
  settingsSetConsent: 'settings:set-consent', // FR-C5/D8 — cloud-data consent flag
  grammarCheck: 'grammar:check', // FR-I7 — grammar check for input/output box
  documentPick: 'document:pick', // FR-C1 — main opens open-dialog, returns metadata + token
  documentTranslate: 'document:translate', // FR-C4 — read (via token) + chunk + translate + rejoin
  documentSave: 'document:save', // FR-C6 — main opens save-dialog, persists translated text
  glossaryGet: 'glossary:get', // FR-C3 — return persisted user glossary terms
  glossaryAdd: 'glossary:add', // FR-C3 — persist a user glossary term
  glossaryRemove: 'glossary:remove', // FR-C3 — remove a user glossary term
  imageTranslate: 'image:translate', // FR-B2 — OCR + translate one image per call (multimodal)
  settingsSetShortcut: 'settings:set-shortcut', // FR-H6 — reregister the global selection shortcut
  settingsSetSelectionLangs: 'settings:set-selection-langs', // FR-H6 — persisted selection language pair
  // NOTE: popup channels live in ./popup-ipc.ts (POPUP_STATE/POPUP_CLOSE) so the
  // sandboxed popup preload shares no runtime chunk with the main preload.
  meetingSessionList: 'meeting:session-list', // FR-D6 — list persisted meeting sessions
  meetingSessionGet: 'meeting:session-get', // FR-D6/D8 — read one session from .lingo
  meetingSessionRename: 'meeting:session-rename', // FR-D6 — persist a new title (AC-094)
  meetingSessionPin: 'meeting:session-pin', // FR-D6 — persist the pinned flag (AC-094)
  meetingSessionEnd: 'meeting:session-end', // FR-D6 — finalize + persist a session (AC-093)
  meetingReportExport: 'meeting:report-export', // FR-D7 — Markdown report in a chosen language (AC-095)
} as const

/** Stable machine-readable error codes the renderer switches on (never the message). */
export type ErrorCode =
  | 'INVALID_INPUT'
  | 'MISSING_API_KEY' // active provider has zero keys at the start of the request
  | 'TRANSLATE_FAILED' // generic/unexpected failure
  | 'CONFIG_WRITE_FAILED'
  | 'INVALID_PROVIDER' // provider arg not in PROVIDERS
  | 'ALL_KEYS_EXHAUSTED' // every key removed as permanently invalid during rotation
  | 'PROVIDER_UNAVAILABLE' // every key failed with a TEMPORARY error and was kept
  | 'MODEL_SYNC_FAILED' // list-models network/4xx/5xx/malformed-body failure (NFR-13, AC-041)
  | 'GRAMMAR_CHECK_FAILED' // grammar provider network/4xx/5xx/malformed-body failure (NFR-I4, AC-056)
  | 'UNSUPPORTED_FORMAT' // picked file's extension not in SUPPORTED_DOC_EXTS — no provider call (AC-067)
  | 'DOC_READ_FAILED' // document file read/write, size-limit or decode failure (AC-073/AC-074)
  | 'DOC_TRANSLATE_FAILED' // unexpected failure during the chunk-translate loop (AC-074)
  | 'CLOUD_CONSENT_REQUIRED' // consent flag is false; content must not leave the machine (AC-070)
  | 'IMAGE_TRANSLATE_FAILED' // provider/parse failure in the image flow (AC-080)
  | 'UNSUPPORTED_IMAGE_FORMAT' // ext ∉ allowlist OR magic bytes not png/jpeg/webp — no provider call (AC-081)
  | 'NO_SELECTION' // quick-translate: selection/clipboard empty — no provider call (AC-085)
  | 'ACCESSIBILITY_PERMISSION_REQUIRED' // native selection capture blocked by macOS permission (AC-088; native adapter)
  | 'SESSION_WRITE_FAILED' // meeting session could not be persisted to .lingo (AC-093/094)
  | 'SESSION_READ_FAILED' // meeting session missing/corrupt on read from .lingo (AC-094)
  | 'REPORT_EXPORT_FAILED' // meeting report render/write failure (AC-095)

export interface IpcError {
  code: ErrorCode
  message: string
}

/** Every IPC call resolves to this envelope — main never throws across the boundary. */
export type Result<T> = { ok: true; data: T } | { ok: false; error: IpcError }

export const MAX_TRANSLATE_TEXT = 5000

// Default global selection shortcut (Electron accelerator syntax, D5/FR-H1). The
// single source of truth; main persists a user override in config.json.
export const DEFAULT_SELECTION_SHORTCUT = 'Control+Shift+T'

// Reject oversized documents before reading them (DoS guard, NFR-C2). Chosen so a
// large document still fits a handful of MAX_TRANSLATE_TEXT chunks.
export const MAX_DOCUMENT_BYTES = 2_000_000

// D10 stage 1 — plain-text formats only; .docx/.pdf are a follow-up (same contract).
export const SUPPORTED_DOC_EXTS = ['.txt', '.md'] as const

// B1 — image formats accepted by the image-translation flow. The renderer filters
// on these first; main re-validates by magic bytes (detectImageFormat), so a forged
// extension can never reach the provider.
export const SUPPORTED_IMAGE_EXTS = ['.png', '.jpg', '.jpeg', '.webp'] as const

// Reject oversized images before reading/sending them to a provider (DoS guard,
// NFR-B6). Applied per image; main is stateless per call so there is no batch cap.
export const MAX_IMAGE_BYTES = 5_000_000

// Renderer-only soft cap on images added at once — pure UX, NOT a security control
// (main enforces nothing per-batch; OQ-B3).
export const MAX_IMAGE_BATCH = 20

// Meeting session bounds — main re-validates every renderer-supplied session field
// (invariant 3) before it is persisted or exported. A session id is used to derive
// the .lingo filename, so it is restricted to a filename-safe charset (no path
// separators, no dots) AND still double-guarded by safeJoin/resolveLingoPath (AC-096).
export const SESSION_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/
export const MAX_SESSION_TITLE = 200
export const MAX_TRANSCRIPT_LINES = 5000
export const MAX_TRANSCRIPT_TEXT = 5000 // per-line source/translated text cap (DoS guard)

/** One utterance line of a meeting transcript. `speaker` is best-effort (null when unknown). */
export interface TranscriptLine {
  speaker: string | null
  sourceText: string
  translatedText: string
}

/**
 * A persisted meeting session (FR-D6). Stored as `.lingo/meetings/<id>.json` — local,
 * non-secret data only; the API key never lives here (invariant 4). `createdAt` is epoch ms.
 */
export interface MeetingSession {
  id: string
  title: string
  pinned: boolean
  createdAt: number
  lines: TranscriptLine[]
  summary: string
}

/** Export a session's report to Markdown in the chosen target language (FR-D7, AC-095). */
export interface ReportExportRequest {
  sessionId: string
  to: string // a known LANGUAGES code (not 'auto'); main re-validates
}

/** Result of a report export — basename only, never an absolute path back to the renderer (invariant 5). */
export interface ReportExportData {
  savedName: string
}

export interface PickedDocument {
  token: string // opaque handle; main maps it to the absolute path — renderer never sees the path
  name: string // basename for display
  ext: string // lowercased extension
  sizeBytes: number
}

export interface DocumentTranslateRequest {
  token: string // from PickedDocument; main resolves it to a main-owned path
  from: string // 'auto' or a LANGUAGES code
  to: string
  context: ContextId
  tone: ToneId
  provider: Provider // main uses this, re-validated
  model: string // re-validated via isModelAllowed before use (AC-038 parity)
  // NOTE: no glossary field — main assembles protected terms from the context
  // constants + persisted user glossary server-side (AC-069). Renderer cannot inject.
}

export interface DocumentTranslateData {
  translated: string // rejoined, structure preserved at feasible level
  chunkCount: number
  detectedLanguage: string | null
}

export interface DocumentSaveRequest {
  content: string
  suggestedName?: string // main derives the actual path from the save dialog (invariant 5)
}

export interface DocumentSaveData {
  saved: boolean // false when the user cancelled the save dialog
  savedName: string // basename only — never an absolute path back to the renderer
}

export interface ImageBBox {
  // Normalized to the image [0..1] so it survives any display scale (best-effort;
  // the provider may omit it — see ImageTextRegion.bbox).
  x: number
  y: number
  w: number
  h: number
}

export interface ImageTextRegion {
  bbox: ImageBBox | null // null → renderer falls back to a list row (OQ-B1)
  sourceText: string // shown in the hover tooltip (AC-078)
  translatedText: string // overlaid / listed
}

export interface ImageTranslateRequest {
  bytes: Uint8Array // raw image bytes (structured clone; main re-validates by magic bytes, OQ-B2)
  ext: string // first-cut filter; main re-validates the true format itself
  from: string // 'auto' or a LANGUAGES code
  to: string
  context: ContextId
  tone: ToneId
  provider: Provider // main uses this, re-validated
  model: string // re-validated via isModelAllowed before use (AC-038 parity)
}

export interface ImageTranslateData {
  regions: ImageTextRegion[]
  detectedLanguage: string | null // populated when from === 'auto' (parity TranslateData)
}

export interface TranslateRequest {
  text: string
  from: string // 'auto' or a LANGUAGES code
  to: string
  context: ContextId
  tone: ToneId
  provider: Provider // DJ7 — main uses this, not the persisted active provider
  model: string // DJ7/DJ8 — validated in main before use (AC-038)
}

export interface TranslateData {
  translated: string
  from: string
  to: string
  detectedLanguage: string | null // populated when from === 'auto' (FR-A4, AC-001)
}

export interface GrammarRequest {
  text: string
  panel: 'input' | 'output' // routing metadata for the renderer; main does not branch on it
  context: ContextId
  tone: ToneId
  provider: Provider // main uses this (like TranslateRequest), not the persisted active provider
  model: string // re-validated in the service via isModelAllowed before use (AC-052)
}

export interface GrammarIssue {
  segment: string // the erroneous span, verbatim from the box text
  suggestion: string // proposed replacement
  explanation?: string // DI-6 best-effort; omitted when the provider gives none
  type?: string // error category, best-effort
}

export interface GrammarResult {
  correctedText: string // whole-box corrected version ("Áp dụng tất cả" → AC-048)
  issues: GrammarIssue[]
}

/**
 * Metadata for a single stored key. Carries NO key material (invariant 4):
 * `index` is a stable position for removal, not derived from the key value.
 */
export interface KeyMetadata {
  index: number
  label: string
}

/**
 * A synced model shown to the renderer — carries NO key material (invariant 4):
 * `id` is the value sent on TranslateRequest (DJ8); `displayName` is a friendly
 * label that falls back to `id` when the provider has none.
 */
export interface ModelMetadata {
  id: string
  displayName: string
  enabled: boolean // FR-J2 — only enabled models appear in TranslateView
}

export interface ProviderMetadata {
  provider: Provider
  keyCount: number
  keys: KeyMetadata[]
  models: ModelMetadata[] // synced + persisted per provider (FR-J1)
  defaultModel: string | null // chosen default modelId, per provider (DJ4)
}

/**
 * The entire settings surface exposed to the renderer — metadata only. No field
 * carries a key value or any secret material (AC-005, AC-010).
 */
export interface SettingsData {
  activeProvider: Provider // = default provider (FR-J5)
  providers: ProviderMetadata[]
  defaultContext: ContextId // init value for TranslateView (FR-J4)
  defaultTone: ToneId // FR-J4
  consentCloud: boolean // FR-C5/D8 — non-secret one-time cloud-data consent flag
  selectionShortcut: string // FR-H1/H6 — the configured global selection accelerator
  selectionFrom: string // FR-H3 — 'auto' or a LANGUAGES code for quick-translate
  selectionTo: string // FR-H3 — a LANGUAGES code for quick-translate
}

/**
 * State pushed from main to the result popup (FR-H4). Its own surface — NOT on
 * `Api`; carries only display text, never a key or a raw error/stack.
 */
export interface PopupState {
  status: 'loading' | 'done' | 'error'
  translated?: string
  detectedLanguage?: string | null
  code?: ErrorCode // set when status === 'error'; the popup maps it to friendly copy
}

/**
 * The dedicated, least-privilege popup bridge (security.md invariant 2). Exposed
 * on `window.popupApi` in the popup renderer ONLY — it must never receive the
 * key-mutating `window.api`. Two fixed methods over two fixed channels.
 */
export interface PopupApi {
  onPopupState(cb: (state: PopupState) => void): () => void // returns an unsubscribe fn
  closePopup(): void
}

/**
 * The allowlisted preload surface — the ONLY way the renderer reaches main.
 * Implemented in src/preload/index.ts, typed onto `window.api` in the renderer.
 * One named method per operation; no raw ipcRenderer, no generic invoke.
 */
export interface Api {
  translate(req: TranslateRequest): Promise<Result<TranslateData>>
  getSettings(): Promise<Result<SettingsData>>
  addKey(provider: Provider, key: string): Promise<Result<SettingsData>>
  removeKey(provider: Provider, index: number): Promise<Result<SettingsData>>
  setActiveProvider(provider: Provider): Promise<Result<SettingsData>>
  syncModels(provider: Provider): Promise<Result<SettingsData>>
  setModelEnabled(provider: Provider, modelId: string, enabled: boolean): Promise<Result<SettingsData>>
  deleteModel(provider: Provider, modelId: string): Promise<Result<SettingsData>>
  setDefaultModel(provider: Provider, modelId: string): Promise<Result<SettingsData>>
  setDefaults(context: ContextId, tone: ToneId): Promise<Result<SettingsData>>
  checkGrammar(req: GrammarRequest): Promise<Result<GrammarResult>>
  setConsent(consent: boolean): Promise<Result<SettingsData>>
  pickDocument(): Promise<Result<PickedDocument | null>> // null = user cancelled the dialog
  translateDocument(req: DocumentTranslateRequest): Promise<Result<DocumentTranslateData>>
  saveDocument(req: DocumentSaveRequest): Promise<Result<DocumentSaveData>>
  getGlossary(): Promise<Result<string[]>>
  addGlossaryTerm(term: string): Promise<Result<string[]>>
  removeGlossaryTerm(term: string): Promise<Result<string[]>>
  translateImage(req: ImageTranslateRequest): Promise<Result<ImageTranslateData>>
  setSelectionShortcut(accel: string): Promise<Result<SettingsData>>
  setSelectionLangs(from: string, to: string): Promise<Result<SettingsData>>
  listMeetingSessions(): Promise<Result<MeetingSession[]>>
  getMeetingSession(sessionId: string): Promise<Result<MeetingSession>>
  renameMeetingSession(sessionId: string, title: string): Promise<Result<MeetingSession>>
  pinMeetingSession(sessionId: string, pinned: boolean): Promise<Result<MeetingSession>>
  endMeetingSession(session: MeetingSession): Promise<Result<MeetingSession>>
  exportMeetingReport(req: ReportExportRequest): Promise<Result<ReportExportData>>
}
