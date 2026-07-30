import { ref } from 'vue'
import type { DocumentTranslateRequest, PickedDocument } from '@shared/ipc'
import { api } from '@/lib/api'
import { ERROR_TEXT } from '@/lib/copy'

// UI/feature logic for the document flow — kept out of the component (layering).
// Talks to main only through the api bridge; maps stable error codes to VN text.
export function useDocumentTranslate() {
  const picked = ref<PickedDocument | null>(null)
  const result = ref('')
  const chunkCount = ref(0)
  const detectedLanguage = ref<string | null>(null)
  const savedName = ref<string | null>(null)
  const error = ref<string | null>(null)
  const needsConsent = ref(false) // set when main returns CLOUD_CONSENT_REQUIRED (AC-070)
  const loading = ref(false)
  const picking = ref(false)

  async function pick(): Promise<void> {
    picking.value = true
    error.value = null
    const res = await api.pickDocument()
    picking.value = false
    if (!res.ok) {
      error.value = ERROR_TEXT[res.error.code]
      return
    }
    if (res.data) {
      picked.value = res.data
      result.value = ''
      chunkCount.value = 0
      savedName.value = null
    }
  }

  async function translate(req: DocumentTranslateRequest): Promise<void> {
    loading.value = true
    error.value = null
    needsConsent.value = false
    result.value = ''
    savedName.value = null
    const res = await api.translateDocument(req)
    loading.value = false
    if (res.ok) {
      result.value = res.data.translated
      chunkCount.value = res.data.chunkCount
      detectedLanguage.value = res.data.detectedLanguage
    } else if (res.error.code === 'CLOUD_CONSENT_REQUIRED') {
      needsConsent.value = true
    } else {
      error.value = ERROR_TEXT[res.error.code]
    }
  }

  async function save(content: string, suggestedName?: string): Promise<void> {
    error.value = null
    savedName.value = null
    const res = await api.saveDocument({ content, suggestedName })
    if (res.ok) {
      if (res.data.saved) savedName.value = res.data.savedName
    } else {
      error.value = ERROR_TEXT[res.error.code]
    }
  }

  return {
    picked,
    result,
    chunkCount,
    detectedLanguage,
    savedName,
    error,
    needsConsent,
    loading,
    picking,
    pick,
    translate,
    save,
  }
}
