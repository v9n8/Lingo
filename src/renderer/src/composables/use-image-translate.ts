import { ref } from 'vue'
import { MAX_IMAGE_BATCH, SUPPORTED_IMAGE_EXTS } from '@shared/ipc'
import type { ImageTextRegion } from '@shared/ipc'
import type { ContextId, Provider, ToneId } from '@shared/providers'
import { api } from '@/lib/api'
import { ERROR_TEXT } from '@/lib/copy'

// UI/feature logic for the image flow — kept out of the component (layering).
// Owns the batch: add/dedupe/filter, read File -> Uint8Array, and the SEQUENTIAL
// one-image-per-call loop (FR-B2/AC-076). Talks to main only through the api
// bridge; maps stable error codes to VN text. Never fetch/ipcRenderer.

// The subset of the DOM File we depend on — keeps the composable testable in the
// node test env (no global File/FileReader).
export interface ImageFileLike {
  name: string
  size: number
  arrayBuffer(): Promise<ArrayBuffer>
}

export type ImageItemStatus = 'pending' | 'processing' | 'done' | 'error'

export interface ImageBatchItem {
  id: string
  name: string
  ext: string
  previewUrl: string // data: URL (CSP img-src 'self' data:); '' until generated
  status: ImageItemStatus
  regions: ImageTextRegion[]
  detectedLanguage: string | null
  error: string | null // friendly VN copy for a per-image failure (AC-080)
}

export interface ImageRunParams {
  from: string
  to: string
  context: ContextId
  tone: ToneId
  provider: Provider
  model: string
}

function extOf(name: string): string {
  const dot = name.lastIndexOf('.')
  return dot >= 0 ? name.slice(dot).toLowerCase() : ''
}

function isSupportedExt(ext: string): boolean {
  return (SUPPORTED_IMAGE_EXTS as readonly string[]).includes(ext)
}

export function useImageTranslate() {
  const items = ref<ImageBatchItem[]>([])
  const needsConsent = ref(false) // set when main returns CLOUD_CONSENT_REQUIRED (AC-083)
  const running = ref(false)

  // Files are held outside the reactive item so the raw bytes are never proxied.
  const files = new Map<string, ImageFileLike>()

  function loadPreview(item: ImageBatchItem, file: ImageFileLike): void {
    // Preview is decoupled from translation: a data: URL keeps CSP unchanged
    // (no blob:). FileReader is absent in the node test env — skip there.
    if (typeof FileReader === 'undefined' || !(file instanceof Blob)) return
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') item.previewUrl = reader.result
    }
    reader.readAsDataURL(file)
  }

  // Add many at once (FR-B1): drop unsupported extensions, dedupe by name+size,
  // and honor the renderer soft cap (MAX_IMAGE_BATCH — UX only, not security).
  function add(incoming: readonly ImageFileLike[]): void {
    for (const file of incoming) {
      if (items.value.length >= MAX_IMAGE_BATCH) break
      const ext = extOf(file.name)
      if (!isSupportedExt(ext)) continue
      const id = `${file.name}:${file.size}`
      if (items.value.some((i) => i.id === id)) continue
      files.set(id, file)
      const item: ImageBatchItem = {
        id,
        name: file.name,
        ext,
        previewUrl: '',
        status: 'pending',
        regions: [],
        detectedLanguage: null,
        error: null,
      }
      items.value.push(item)
      loadPreview(item, file)
    }
  }

  function remove(id: string): void {
    files.delete(id)
    items.value = items.value.filter((i) => i.id !== id)
  }

  function reset(): void {
    files.clear()
    items.value = []
    needsConsent.value = false
  }

  // Sequential loop, one image per IPC call (B3/AC-076). Each result is written
  // back the moment it lands, so the view renders per image. A single image's
  // failure sets its own status and the loop continues (AC-080). A consent block
  // stops the batch (global gate) and flags needsConsent so the UI can prompt.
  async function run(params: ImageRunParams): Promise<void> {
    needsConsent.value = false
    running.value = true
    for (const item of items.value) {
      if (item.status === 'done') continue
      if (needsConsent.value) break
      const file = files.get(item.id)
      if (!file) {
        item.status = 'error'
        item.error = ERROR_TEXT.INVALID_INPUT
        continue
      }
      item.status = 'processing'
      item.error = null
      const bytes = new Uint8Array(await file.arrayBuffer())
      const res = await api.translateImage({ bytes, ext: item.ext, ...params })
      if (res.ok) {
        item.regions = res.data.regions
        item.detectedLanguage = res.data.detectedLanguage
        item.status = 'done'
      } else if (res.error.code === 'CLOUD_CONSENT_REQUIRED') {
        needsConsent.value = true
        item.status = 'pending'
        break
      } else {
        item.status = 'error'
        item.error = ERROR_TEXT[res.error.code]
      }
    }
    running.value = false
  }

  return { items, needsConsent, running, add, remove, reset, run }
}
