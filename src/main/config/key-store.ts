import { readFileSync, writeFileSync } from 'node:fs'
import type { ContextId, Provider, ToneId } from '@shared/providers'
import { DEFAULT_CONTEXT, DEFAULT_MODELS, DEFAULT_TONE, PROVIDERS, isContextId, isProvider, isToneId } from '@shared/providers'
import type { ModelMetadata, SettingsData } from '@shared/ipc'
import { DEFAULT_SELECTION_SHORTCUT } from '@shared/ipc'
import { isKnownLanguage } from '@shared/types'
import type { ModelInfo } from '../adapters/providers'
import { configFilePath } from './paths'

// The ONLY module where an API key value exists. Keys are read from a gitignored
// config .json in the main process (security.md invariant 4) and only ever leave
// this module by being passed into a provider adapter — never over IPC, never
// into a log. safeStorage is a future hardening option; the file is the store.

interface StoredModel {
  id: string
  displayName: string
  enabled: boolean
}

// Q1=B: keys stay a Record<Provider,string[]>; model/default state lives in
// additive sibling maps so legacy files read unchanged (NFR-14/AC-043).
interface ConfigShape {
  activeProvider: Provider
  providers: Record<Provider, string[]>
  models: Record<Provider, StoredModel[]>
  defaultModel: Record<Provider, string | null>
  // Per-provider tombstone: ids the user deleted. syncModels never re-adds them
  // (FR-8, AC-008). Internal to the config — never on SettingsData/metadata.
  deletedModels: Record<Provider, string[]>
  defaultContext: ContextId
  defaultTone: ToneId
  consentCloud: boolean // D8 — non-secret cloud-data consent; never a key/secret
  // H3 — quick-translate settings; non-secret, legacy-safe (absent → defaults).
  selectionShortcut: string
  selectionFrom: string
  selectionTo: string
}

// H3 defaults: detect source, translate to Vietnamese (the app's UI language).
const DEFAULT_SELECTION_FROM = 'auto'
const DEFAULT_SELECTION_TO = 'vi'

function emptyProviders(): Record<Provider, string[]> {
  return { gemini: [], openai: [] }
}

function emptyModels(): Record<Provider, StoredModel[]> {
  return { gemini: [], openai: [] }
}

function emptyDefaultModel(): Record<Provider, string | null> {
  return { gemini: null, openai: null }
}

function emptyDeletedModels(): Record<Provider, string[]> {
  return { gemini: [], openai: [] }
}

function defaultConfig(): ConfigShape {
  return {
    activeProvider: 'gemini',
    providers: emptyProviders(),
    models: emptyModels(),
    defaultModel: emptyDefaultModel(),
    deletedModels: emptyDeletedModels(),
    defaultContext: DEFAULT_CONTEXT,
    defaultTone: DEFAULT_TONE,
    consentCloud: false,
    selectionShortcut: DEFAULT_SELECTION_SHORTCUT,
    selectionFrom: DEFAULT_SELECTION_FROM,
    selectionTo: DEFAULT_SELECTION_TO,
  }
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

function parseModels(raw: unknown): Record<Provider, StoredModel[]> {
  const out = emptyModels()
  if (!raw || typeof raw !== 'object') return out
  const obj = raw as Record<string, unknown>
  for (const p of PROVIDERS) {
    const arr = obj[p]
    if (!Array.isArray(arr)) continue
    out[p] = arr
      .filter((m): m is Record<string, unknown> => !!m && typeof m === 'object')
      .filter((m) => typeof m['id'] === 'string' && (m['id'] as string).length > 0)
      .map((m) => ({
        id: m['id'] as string,
        displayName:
          typeof m['displayName'] === 'string' && (m['displayName'] as string).length > 0
            ? (m['displayName'] as string)
            : (m['id'] as string),
        enabled: m['enabled'] !== false, // default-safe: missing/true → enabled
      }))
  }
  return out
}

function parseDeletedModels(raw: unknown): Record<Provider, string[]> {
  const out = emptyDeletedModels()
  if (!raw || typeof raw !== 'object') return out
  const obj = raw as Record<string, unknown>
  for (const p of PROVIDERS) {
    const arr = obj[p]
    if (Array.isArray(arr)) {
      out[p] = arr.filter((id): id is string => typeof id === 'string' && id.length > 0)
    }
  }
  return out
}

function parseDefaultModel(raw: unknown): Record<Provider, string | null> {
  const out = emptyDefaultModel()
  if (!raw || typeof raw !== 'object') return out
  const obj = raw as Record<string, unknown>
  for (const p of PROVIDERS) {
    if (typeof obj[p] === 'string' && (obj[p] as string).length > 0) out[p] = obj[p] as string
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
    // Missing model/default fields (a pre-Epic-J config) fall back to safe
    // defaults so first-run and old files load without error (AC-043).
    return {
      activeProvider: isProvider(active) ? active : 'gemini',
      providers: parseProviders(obj['providers']),
      models: parseModels(obj['models']),
      defaultModel: parseDefaultModel(obj['defaultModel']),
      // Legacy files (pre-tombstone) lack this → empty per provider (AC-008 legacy-safe).
      deletedModels: parseDeletedModels(obj['deletedModels']),
      defaultContext: isContextId(obj['defaultContext']) ? obj['defaultContext'] : DEFAULT_CONTEXT,
      defaultTone: isToneId(obj['defaultTone']) ? obj['defaultTone'] : DEFAULT_TONE,
      // Legacy files (pre-Epic-C) lack the flag → default false: no cloud send
      // without an explicit opt-in (D8, AC-071).
      consentCloud: obj['consentCloud'] === true,
      // Pre-Epic-H files lack these → fall back to the defaults (legacy-safe, H3).
      selectionShortcut:
        typeof obj['selectionShortcut'] === 'string' && (obj['selectionShortcut'] as string).length > 0
          ? (obj['selectionShortcut'] as string)
          : DEFAULT_SELECTION_SHORTCUT,
      selectionFrom: isKnownLanguage(obj['selectionFrom']) ? obj['selectionFrom'] : DEFAULT_SELECTION_FROM,
      selectionTo: isKnownLanguage(obj['selectionTo']) ? obj['selectionTo'] : DEFAULT_SELECTION_TO,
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

export function getModels(provider: Provider): StoredModel[] {
  return readConfig().models[provider]
}

/**
 * Merge a fresh sync into the stored set (Q2/Q5): preserve the enabled flag of
 * models already present (by id), default new models to enabled, drop models
 * the provider no longer returns, and reset defaultModel if it vanished or got
 * disabled — TranslateView then falls back to first-enabled / DEFAULT_MODELS.
 */
export function setModels(provider: Provider, fetched: ModelInfo[]): void {
  const config = readConfig()
  // A deleted model stays gone across syncs (FR-8, AC-008).
  const tombstoned = new Set(config.deletedModels[provider])
  const fetchedKept = fetched.filter((m) => !tombstoned.has(m.id))
  const previous = new Map(config.models[provider].map((m) => [m.id, m]))
  const merged: StoredModel[] = fetchedKept.map((m) => ({
    id: m.id,
    displayName: m.displayName,
    enabled: previous.get(m.id)?.enabled ?? true,
  }))
  config.models[provider] = merged

  const current = config.defaultModel[provider]
  if (current && !merged.some((m) => m.id === current && m.enabled)) {
    config.defaultModel[provider] = null
  }
  writeConfig(config)
}

export function setModelEnabled(provider: Provider, modelId: string, enabled: boolean): void {
  const config = readConfig()
  const model = config.models[provider].find((m) => m.id === modelId)
  if (!model) return
  model.enabled = enabled
  // A disabled model can no longer be the default.
  if (!enabled && config.defaultModel[provider] === modelId) config.defaultModel[provider] = null
  writeConfig(config)
}

/**
 * Permanently delete a model (FR-7): drop it from the synced set, record it in
 * the tombstone so syncModels never re-adds it (dedup), and clear defaultModel
 * when it was the deleted id (AC-007).
 */
export function removeModel(provider: Provider, modelId: string): void {
  const config = readConfig()
  config.models[provider] = config.models[provider].filter((m) => m.id !== modelId)
  if (!config.deletedModels[provider].includes(modelId)) config.deletedModels[provider].push(modelId)
  if (config.defaultModel[provider] === modelId) config.defaultModel[provider] = null
  writeConfig(config)
}

export function getDefaultModel(provider: Provider): string | null {
  return readConfig().defaultModel[provider]
}

export function setDefaultModel(provider: Provider, modelId: string): void {
  const config = readConfig()
  config.defaultModel[provider] = modelId
  writeConfig(config)
}

/** One-time cloud-data consent (D8). A non-secret app setting, never a key value. */
export function getConsent(): boolean {
  return readConfig().consentCloud
}

export function setConsent(consent: boolean): void {
  const config = readConfig()
  config.consentCloud = consent
  writeConfig(config)
}

export function getDefaults(): { context: ContextId; tone: ToneId } {
  const config = readConfig()
  return { context: config.defaultContext, tone: config.defaultTone }
}

export function setDefaults(context: ContextId, tone: ToneId): void {
  const config = readConfig()
  config.defaultContext = context
  config.defaultTone = tone
  writeConfig(config)
}

/** The persisted global selection accelerator (H3). Read at startup by main. */
export function getSelectionShortcut(): string {
  return readConfig().selectionShortcut
}

export function setSelectionShortcut(accel: string): void {
  const config = readConfig()
  config.selectionShortcut = accel
  writeConfig(config)
}

export function getSelectionLangs(): { from: string; to: string } {
  const config = readConfig()
  return { from: config.selectionFrom, to: config.selectionTo }
}

export function setSelectionLangs(from: string, to: string): void {
  const config = readConfig()
  config.selectionFrom = from
  config.selectionTo = to
  writeConfig(config)
}

/**
 * The model the quick-translate flow should use for a provider: the saved default
 * when still enabled, else the first enabled model, else the hardcoded fallback
 * (mirrors the renderer's defaultModelFor — DJ6). The result always satisfies
 * isModelAllowed, so the shortcut flow never trips the model gate.
 */
export function getPreferredModel(provider: Provider): string {
  const enabled = getModels(provider).filter((m) => m.enabled)
  const saved = getDefaultModel(provider)
  if (saved && enabled.some((m) => m.id === saved)) return saved
  if (enabled.length > 0) return enabled[0].id
  return DEFAULT_MODELS[provider]
}

/**
 * A requested model is allowed iff it is in the provider's enabled synced set;
 * when the provider has NOT been synced yet, only the hardcoded fallback is
 * accepted (DJ6). An arbitrary or `../`-bearing string is always rejected — this
 * is the trust-boundary gate before the model reaches a URL/prompt (AC-038).
 */
export function isModelAllowed(provider: Provider, model: string): boolean {
  const enabled = getModels(provider).filter((m) => m.enabled)
  if (enabled.length > 0) return enabled.some((m) => m.id === model)
  return model === DEFAULT_MODELS[provider]
}

function modelMetadata(models: StoredModel[]): ModelMetadata[] {
  return models.map((m) => ({ id: m.id, displayName: m.displayName, enabled: m.enabled }))
}

/** Metadata-only view for the renderer — no key value ever leaves main (AC-005/010/040). */
export function getMetadata(): SettingsData {
  const config = readConfig()
  return {
    activeProvider: config.activeProvider,
    defaultContext: config.defaultContext,
    defaultTone: config.defaultTone,
    consentCloud: config.consentCloud,
    selectionShortcut: config.selectionShortcut,
    selectionFrom: config.selectionFrom,
    selectionTo: config.selectionTo,
    providers: PROVIDERS.map((provider) => {
      const keys = config.providers[provider]
      return {
        provider,
        keyCount: keys.length,
        keys: keys.map((_, index) => ({ index, label: `Key ${index + 1}` })),
        models: modelMetadata(config.models[provider]),
        defaultModel: config.defaultModel[provider],
      }
    }),
  }
}
