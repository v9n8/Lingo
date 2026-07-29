import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import type { ProviderMetadata, Result, SettingsData } from '@shared/ipc'
import type { Provider } from '@shared/providers'
import { api } from '@/lib/api'

// Client state only — the store holds provider metadata (key counts/labels),
// never a key value (invariant 4). All mutations go through the preload bridge.
export const useSettingsStore = defineStore('settings', () => {
  const activeProvider = ref<Provider>('gemini')
  const providers = ref<ProviderMetadata[]>([])
  const saving = ref(false)
  const error = ref<string | null>(null)

  function apply(data: SettingsData): void {
    activeProvider.value = data.activeProvider
    providers.value = data.providers
  }

  const activeMetadata = computed(() =>
    providers.value.find((p) => p.provider === activeProvider.value),
  )
  const hasActiveKey = computed(() => (activeMetadata.value?.keyCount ?? 0) > 0)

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
    error.value = 'Could not save settings.'
    return false
  }

  const addKey = (provider: Provider, key: string): Promise<boolean> => run(() => api.addKey(provider, key))
  const removeKey = (provider: Provider, index: number): Promise<boolean> =>
    run(() => api.removeKey(provider, index))
  const setActiveProvider = (provider: Provider): Promise<boolean> =>
    run(() => api.setActiveProvider(provider))

  return {
    activeProvider,
    providers,
    saving,
    error,
    activeMetadata,
    hasActiveKey,
    refresh,
    addKey,
    removeKey,
    setActiveProvider,
  }
})
