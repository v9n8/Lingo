import { ipcMain } from 'electron'
import { IPC, MAX_TRANSLATE_TEXT } from '@shared/ipc'
import type { GrammarRequest, GrammarResult, Result } from '@shared/ipc'
import { isContextId, isProvider, isToneId } from '@shared/providers'
import { checkGrammar } from '../services/grammar'

/** Type guard — every IPC arg is treated as hostile (invariant 3). Exported for tests. */
export function isGrammarRequest(x: unknown): x is GrammarRequest {
  if (!x || typeof x !== 'object') return false
  const r = x as Record<string, unknown>
  return (
    typeof r.text === 'string' &&
    r.text.length > 0 &&
    r.text.length <= MAX_TRANSLATE_TEXT &&
    (r.panel === 'input' || r.panel === 'output') &&
    isContextId(r.context) &&
    isToneId(r.tone) &&
    isProvider(r.provider) &&
    // Shape only — model membership is re-checked in the service against the
    // provider's enabled synced set before use (AC-052).
    typeof r.model === 'string' &&
    r.model.length > 0
  )
}

export function registerGrammarIpc(): void {
  ipcMain.handle(IPC.grammarCheck, async (_e, req: unknown): Promise<Result<GrammarResult>> => {
    if (!isGrammarRequest(req)) {
      return { ok: false, error: { code: 'INVALID_INPUT', message: 'Malformed grammar request' } }
    }
    return checkGrammar(req)
  })
}
