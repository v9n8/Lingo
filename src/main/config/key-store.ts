import { readFileSync, writeFileSync } from 'node:fs'
import type { Provider } from '@shared/providers'
import { PROVIDERS, isProvider } from '@shared/providers'
import type { SettingsData } from '@shared/ipc'
import { configFilePath } from './paths'

// The ONLY module where an API key value exists. Keys are read from a gitignored
// config .json in the main process (security.md invariant 4) and only ever leave
// this module by being passed into a provider adapter — never over IPC, never
// into a log. safeStorage is a future hardening option; the file is the store.

interface ConfigShape {
  activeProvider: Provider
  providers: Record<Provider, string[]>
}

function emptyProviders(): Record<Provider, string[]> {
  return { gemini: [], claude: [], openai: [] }
}

function defaultConfig(): ConfigShape {
  return { activeProvider: 'gemini', providers: emptyProviders() }
}

function parseProviders(raw: unknown): Record<Provider, string[]> {
  const out = emptyProviders()
  if (!raw || typeof raw !== 'object') return out
  const obj = raw as Record<string, unknown>
  for (const p of PROVIDERS) {
    const arr = obj[p]
    if (Array.isArray(arr)) {
      out[p] = arr.filter((k): k is string => typeof k === 'string' && k.length > 0)
    }
  }
  return out
}

function readConfig(): ConfigShape {
  try {
    const parsed: unknown = JSON.parse(readFileSync(configFilePath(), 'utf-8'))
    if (!parsed || typeof parsed !== 'object') return defaultConfig()
    const obj = parsed as Record<string, unknown>
    // Legacy scaffold-era `{ apiKey }` files carry no provider — discard and
    // start clean (plan §8 Q1). The user re-adds keys against a known provider.
    if (!('providers' in obj)) return defaultConfig()
    const active = obj['activeProvider']
    return {
      activeProvider: isProvider(active) ? active : 'gemini',
      providers: parseProviders(obj['providers']),
    }
  } catch {
    // Missing/corrupt config is a normal first-run state, not an error to surface.
    return defaultConfig()
  }
}

function writeConfig(config: ConfigShape): void {
  writeFileSync(configFilePath(), JSON.stringify(config, null, 2), { mode: 0o600 })
}

export function getActiveProvider(): Provider {
  return readConfig().activeProvider
}

export function setActiveProvider(provider: Provider): void {
  const config = readConfig()
  config.activeProvider = provider
  writeConfig(config)
}

/** Raw keys — for main-side adapter use only. Never return these over IPC. */
export function getKeys(provider: Provider): string[] {
  return readConfig().providers[provider]
}

export function addKey(provider: Provider, key: string): void {
  const config = readConfig()
  config.providers[provider].push(key)
  writeConfig(config)
}

export function removeKeyAt(provider: Provider, index: number): void {
  const config = readConfig()
  if (index >= 0 && index < config.providers[provider].length) {
    config.providers[provider].splice(index, 1)
    writeConfig(config)
  }
}

/** Metadata-only view for the renderer — no key value ever leaves main (AC-005/010). */
export function getMetadata(): SettingsData {
  const config = readConfig()
  return {
    activeProvider: config.activeProvider,
    providers: PROVIDERS.map((provider) => {
      const keys = config.providers[provider]
      return {
        provider,
        keyCount: keys.length,
        keys: keys.map((_, index) => ({ index, label: `Key ${index + 1}` })),
      }
    }),
  }
}
