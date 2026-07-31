import { defineStore } from 'pinia'
import { computed, reactive, ref } from 'vue'
import type { ModelMetadata, ProviderMetadata, Result, SettingsData } from '@shared/ipc'
import type { ContextId, Provider, ToneId } from '@shared/providers'
import { DEFAULT_CONTEXT, DEFAULT_MODELS, DEFAULT_TONE } from '@shared/providers'
import { DEFAULT_SELECTION_SHORTCUT } from '@shared/ipc'
import { api } from '@/lib/api'

// Client state only — the store holds provider metadata (key counts/labels,
// model metadata), never a key value (invariant 4). All mutations go through
// the preload bridge.
export const useSettingsStore = defineStore('settings', () => {
  const activeProvider = ref<Provider>('gemini')
  const providers = ref<ProviderMetadata[]>([])
  const defaultContext = ref<ContextId>(DEFAULT_CONTEXT)
  const defaultTone = ref<ToneId>(DEFAULT_TONE)
  const consentCloud = ref(false)
  const selectionShortcut = ref<string>(DEFAULT_SELECTION_SHORTCUT)
  const selectionFrom = ref<string>('auto')
  const selectionTo = ref<string>('vi')
  const glossary = ref<string[]>([])
  const saving = ref(false)
  const syncing = reactive<Record<Provider, boolean>>({ gemini: false, openai: false })
  const error = ref<string | null>(null)

  function apply(data: SettingsData): void {
    activeProvider.value = data.activeProvider
    providers.value = data.providers
    defaultContext.value = data.defaultContext
    defaultTone.value = data.defaultTone
    consentCloud.value = data.consentCloud
    selectionShortcut.value = data.selectionShortcut
    selectionFrom.value = data.selectionFrom
    selectionTo.value = data.selectionTo
  }

  const activeMetadata = computed(() => providers.value.find((p) => p.provider === activeProvider.value))
  const hasActiveKey = computed(() => (activeMetadata.value?.keyCount ?? 0) > 0)

  function metadataFor(provider: Provider): ProviderMetadata | undefined {
    return providers.value.find((p) => p.provider === provider)
  }

  function hasKey(provider: Provider): boolean {
    return (metadataFor(provider)?.keyCount ?? 0) > 0
  }

  function enabledModelsFor(provider: Provider): ModelMetadata[] {
    return metadataFor(provider)?.models.filter((m) => m.enabled) ?? []
  }

  // The model TranslateView should initialize to: the saved default when it is
  // still enabled, else the first enabled model, else the hardcoded fallback (DJ6).
  function defaultModelFor(provider: Provider): string {
    const enabled = enabledModelsFor(provider)
    const saved = metadataFor(provider)?.defaultModel
    if (saved && enabled.some((m) => m.id === saved)) return saved
    if (enabled.length > 0) return enabled[0].id
    return DEFAULT_MODELS[provider]
  }

  async function refresh(): Promise<void> {
    const res = await api.getSettings()
    if (res.ok) apply(res.data)
  }

  async function run(op: () => Promise<Result<SettingsData>>): Promise<boolean> {
    saving.value = true
    error.value = null
    const res = await op()
    saving.value = false
    if (res.ok) {
      apply(res.data)
      return true
    }
    error.value = res.error.code
    return false
  }

  const addKey = (provider: Provider, key: string): Promise<boolean> => run(() => api.addKey(provider, key))
  const removeKey = (provider: Provider, index: number): Promise<boolean> => run(() => api.removeKey(provider, index))
  const setActiveProvider = (provider: Provider): Promise<boolean> => run(() => api.setActiveProvider(provider))
  const setModelEnabled = (provider: Provider, modelId: string, enabled: boolean): Promise<boolean> =>
    run(() => api.setModelEnabled(provider, modelId, enabled))
  const deleteModel = (provider: Provider, modelId: string): Promise<boolean> =>
    run(() => api.deleteModel(provider, modelId))
  const setDefaultModel = (provider: Provider, modelId: string): Promise<boolean> =>
    run(() => api.setDefaultModel(provider, modelId))
  const setDefaults = (context: ContextId, tone: ToneId): Promise<boolean> =>
    run(() => api.setDefaults(context, tone))
  const setConsent = (consent: boolean): Promise<boolean> => run(() => api.setConsent(consent))
  const setSelectionShortcut = (accel: string): Promise<boolean> => run(() => api.setSelectionShortcut(accel))
  const setSelectionLangs = (from: string, to: string): Promise<boolean> =>
    run(() => api.setSelectionLangs(from, to))

  // Glossary is client metadata only — the store never sends it on a translate
  // request (main assembles protected terms server-side, AC-069).
  async function loadGlossary(): Promise<void> {
    const res = await api.getGlossary()
    if (res.ok) glossary.value = res.data
  }

  async function runGlossary(op: () => Promise<Result<string[]>>): Promise<boolean> {
    error.value = null
    const res = await op()
    if (res.ok) {
      glossary.value = res.data
      return true
    }
    error.value = res.error.code
    return false
  }

  const addGlossaryTerm = (term: string): Promise<boolean> => runGlossary(() => api.addGlossaryTerm(term))
  const removeGlossaryTerm = (term: string): Promise<boolean> => runGlossary(() => api.removeGlossaryTerm(term))

  // Sync has its own per-provider flag: it is slow and provider-scoped, so the
  // button spinner must not block the whole settings form.
  async function syncModels(provider: Provider): Promise<boolean> {
    syncing[provider] = true
    error.value = null
    const res = await api.syncModels(provider)
    syncing[provider] = false
    if (res.ok) {
      apply(res.data)
      return true
    }
    error.value = res.error.code
    return false
  }

  return {
    activeProvider,
    providers,
    defaultContext,
    defaultTone,
    consentCloud,
    selectionShortcut,
    selectionFrom,
    selectionTo,
    glossary,
    saving,
    syncing,
    error,
    activeMetadata,
    hasActiveKey,
    metadataFor,
    hasKey,
    enabledModelsFor,
    defaultModelFor,
    refresh,
    addKey,
    removeKey,
    setActiveProvider,
    setModelEnabled,
    deleteModel,
    setDefaultModel,
    setDefaults,
    setConsent,
    setSelectionShortcut,
    setSelectionLangs,
    loadGlossary,
    addGlossaryTerm,
    removeGlossaryTerm,
    syncModels,
  }
})
