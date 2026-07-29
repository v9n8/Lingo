import { ref } from 'vue'
import type { ErrorCode, TranslateRequest } from '@shared/ipc'
import { api } from '@/lib/api'

// Maps a stable error code (never the message string) to friendly UI text.
const ERROR_TEXT: Record<ErrorCode, string> = {
  INVALID_INPUT: 'Please enter some text to translate.',
  MISSING_API_KEY: 'No API key configured. Add one in Settings.',
  TRANSLATE_FAILED: 'Translation failed. Check your connection and try again.',
  CONFIG_WRITE_FAILED: 'Could not save settings.',
  INVALID_PROVIDER: 'Unknown provider selected.',
  ALL_KEYS_EXHAUSTED: 'All API keys for this provider were invalid. Add a new key in Settings.',
  PROVIDER_UNAVAILABLE: 'The provider is temporarily unavailable. Please try again later.',
}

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
