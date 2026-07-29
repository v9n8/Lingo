// IPC contract — the single source of truth shared by main and renderer.
// A channel name + its request/response types IS the contract. See
// .claude/rules/architecture.md and skills/ipc-contract-design.

export const IPC = {
  translateRun: 'translate:run',
  settingsGet: 'settings:get',
  settingsSetApiKey: 'settings:set-api-key',
} as const

/** Stable machine-readable error codes the renderer switches on (never the message). */
export type ErrorCode =
  | 'INVALID_INPUT'
  | 'MISSING_API_KEY'
  | 'TRANSLATE_FAILED'
  | 'CONFIG_WRITE_FAILED'

export interface IpcError {
  code: ErrorCode
  message: string
}

/** Every IPC call resolves to this envelope — main never throws across the boundary. */
export type Result<T> = { ok: true; data: T } | { ok: false; error: IpcError }

export const MAX_TRANSLATE_TEXT = 5000

export interface TranslateRequest {
  text: string
  from: string
  to: string
}

export interface TranslateData {
  translated: string
  from: string
  to: string
}

/** Settings exposed to the renderer — note the API key VALUE is never included. */
export interface SettingsData {
  hasApiKey: boolean
}

/**
 * The allowlisted preload surface — the ONLY way the renderer reaches main.
 * Implemented in src/preload/index.ts, typed onto `window.api` in the renderer.
 * One named method per operation; no raw ipcRenderer, no generic invoke.
 */
export interface Api {
  translate(req: TranslateRequest): Promise<Result<TranslateData>>
  getSettings(): Promise<Result<SettingsData>>
  setApiKey(key: string): Promise<Result<SettingsData>>
}
