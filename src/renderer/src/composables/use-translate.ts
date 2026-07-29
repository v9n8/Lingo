import { ref } from 'vue'
import type { TranslateRequest } from '@shared/ipc'
import { api } from '@/lib/api'
import { ERROR_TEXT } from '@/lib/copy'

export function useTranslate() {
  const result = ref('')
  const detectedLanguage = ref<string | null>(null)
  const error = ref<string | null>(null)
  const loading = ref(false)

  async function translate(req: TranslateRequest): Promise<void> {
    loading.value = true
    error.value = null
    result.value = ''
    detectedLanguage.value = null
    const res = await api.translate(req)
    loading.value = false
    if (res.ok) {
      result.value = res.data.translated
      detectedLanguage.value = res.data.detectedLanguage
    } else {
      error.value = ERROR_TEXT[res.error.code]
    }
  }

  return { result, detectedLanguage, error, loading, translate }
}
