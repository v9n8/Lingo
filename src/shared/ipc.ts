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
  settingsSetDefaultModel: 'settings:set-default-model', // FR-J3
  settingsSetDefaults: 'settings:set-defaults', // FR-J4 (context + tone)
  grammarCheck: 'grammar:check', // FR-I7 — grammar check for input/output box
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

export interface IpcError {
  code: ErrorCode
  message: string
}

/** Every IPC call resolves to this envelope — main never throws across the boundary. */
export type Result<T> = { ok: true; data: T } | { ok: false; error: IpcError }

export const MAX_TRANSLATE_TEXT = 5000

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
  setDefaultModel(provider: Provider, modelId: string): Promise<Result<SettingsData>>
  setDefaults(context: ContextId, tone: ToneId): Promise<Result<SettingsData>>
  checkGrammar(req: GrammarRequest): Promise<Result<GrammarResult>>
}
