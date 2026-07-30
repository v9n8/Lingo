import { ipcMain } from 'electron'
import { IPC, MAX_TRANSLATE_TEXT } from '@shared/ipc'
import type { Result, TranslateData, TranslateRequest } from '@shared/ipc'
import { isContextId, isProvider, isToneId } from '@shared/providers'
import { translate } from '../services/translate'

/** Type guard — every IPC arg is treated as hostile (invariant 3). Exported for tests. */
export function isTranslateRequest(x: unknown): x is TranslateRequest {
  if (!x || typeof x !== 'object') return false
  const r = x as Record<string, unknown>
  return (
    typeof r.text === 'string' &&
    r.text.length > 0 &&
    r.text.length <= MAX_TRANSLATE_TEXT &&
    typeof r.from === 'string' &&
    typeof r.to === 'string' &&
    isContextId(r.context) &&
    isToneId(r.tone) &&
    isProvider(r.provider) &&
    // Shape only — model membership is re-checked in the service against the
    // provider's enabled synced set before use (AC-038).
    typeof r.model === 'string' &&
    r.model.length > 0
  )
}

export function registerTranslateIpc(): void {
  ipcMain.handle(IPC.translateRun, async (_e, req: unknown): Promise<Result<TranslateData>> => {
    if (!isTranslateRequest(req)) {
      return { ok: false, error: { code: 'INVALID_INPUT', message: 'Malformed translate request' } }
    }
    return translate(req)
  })
}
