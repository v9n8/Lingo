import { defineStore } from 'pinia'
import { ref } from 'vue'
import { api } from '@/lib/api'

export const useSettingsStore = defineStore('settings', () => {
  const hasApiKey = ref(false)
  const saving = ref(false)
  const error = ref<string | null>(null)

  async function refresh(): Promise<void> {
    const res = await api.getSettings()
    if (res.ok) hasApiKey.value = res.data.hasApiKey
  }

  async function saveApiKey(key: string): Promise<boolean> {
    saving.value = true
    error.value = null
    const res = await api.setApiKey(key)
    saving.value = false
    if (res.ok) {
      hasApiKey.value = res.data.hasApiKey
      return true
    }
    error.value = 'Could not save the API key.'
    return false
  }

  return { hasApiKey, saving, error, refresh, saveApiKey }
})
