import { readFileSync, writeFileSync } from 'node:fs'
import { configFilePath } from './paths'

// The API key lives ONLY in the main process, read from a gitignored config
// .json (security.md invariant 4). It never crosses IPC into the renderer.
// safeStorage is a future hardening option; for now the file is the store.

interface ConfigShape {
  apiKey?: string
}

function readConfig(): ConfigShape {
  try {
    const raw = readFileSync(configFilePath(), 'utf-8')
    const parsed: unknown = JSON.parse(raw)
    if (parsed && typeof parsed === 'object' && typeof (parsed as ConfigShape).apiKey === 'string') {
      return { apiKey: (parsed as ConfigShape).apiKey }
    }
    return {}
  } catch {
    // Missing/corrupt config is a normal first-run state, not an error to surface.
    return {}
  }
}

/** The raw key — for main-side use only (never return this over IPC). */
export function loadApiKey(): string | null {
  const key = readConfig().apiKey
  return key && key.length > 0 ? key : null
}

export function hasApiKey(): boolean {
  return loadApiKey() !== null
}

export function saveApiKey(apiKey: string): void {
  writeFileSync(configFilePath(), JSON.stringify({ apiKey }, null, 2), { mode: 0o600 })
}
