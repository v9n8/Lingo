import { ipcMain } from 'electron'
import { IPC, MAX_IMAGE_BYTES } from '@shared/ipc'
import type { ImageTranslateData, ImageTranslateRequest, Result } from '@shared/ipc'
import { isContextId, isProvider, isToneId } from '@shared/providers'
import { translateImage } from '../services/translate-image'

/** Type guard — every IPC arg is treated as hostile (invariant 3). Exported for tests. */
export function isImageTranslateRequest(x: unknown): x is ImageTranslateRequest {
  if (!x || typeof x !== 'object') return false
  const r = x as Record<string, unknown>
  return (
    // Raw bytes cross IPC as a Uint8Array (structured clone). Size bound is the
    // DoS guard (AC-082); the true format is re-derived in the service (AC-081).
    r.bytes instanceof Uint8Array &&
    r.bytes.length > 0 &&
    r.bytes.length <= MAX_IMAGE_BYTES &&
    // Shape only — ext membership + magic-byte format are re-checked in the service.
    typeof r.ext === 'string' &&
    r.ext.length > 0 &&
    typeof r.from === 'string' &&
    typeof r.to === 'string' &&
    isContextId(r.context) &&
    isToneId(r.tone) &&
    isProvider(r.provider) &&
    // Shape only — model membership is re-checked in the service (AC-038 parity).
    typeof r.model === 'string' &&
    r.model.length > 0
  )
}

export function registerImageIpc(): void {
  ipcMain.handle(IPC.imageTranslate, (_e, req: unknown): Promise<Result<ImageTranslateData>> | Result<ImageTranslateData> => {
    if (!isImageTranslateRequest(req)) {
      return { ok: false, error: { code: 'INVALID_INPUT', message: 'Malformed image request' } }
    }
    return translateImage(req)
  })
}
