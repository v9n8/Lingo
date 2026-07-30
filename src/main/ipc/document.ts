import { basename } from 'node:path'
import { writeFileSync } from 'node:fs'
import { BrowserWindow, dialog, ipcMain } from 'electron'
import { IPC, SUPPORTED_DOC_EXTS } from '@shared/ipc'
import type {
  DocumentSaveData,
  DocumentSaveRequest,
  DocumentTranslateData,
  DocumentTranslateRequest,
  PickedDocument,
  Result,
} from '@shared/ipc'
import { isContextId, isProvider, isToneId } from '@shared/providers'
import { DocumentSourceError, registerSource } from '../services/document-source'
import { translateDocument } from '../services/translate-document'

/** Type guard — every IPC arg is treated as hostile (invariant 3). Exported for tests. */
export function isDocumentTranslateRequest(x: unknown): x is DocumentTranslateRequest {
  if (!x || typeof x !== 'object') return false
  const r = x as Record<string, unknown>
  return (
    typeof r.token === 'string' &&
    r.token.length > 0 &&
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

/** Type guard for the save payload — content string, optional suggested basename. */
export function isDocumentSaveRequest(x: unknown): x is DocumentSaveRequest {
  if (!x || typeof x !== 'object') return false
  const r = x as Record<string, unknown>
  return typeof r.content === 'string' && (r.suggestedName === undefined || typeof r.suggestedName === 'string')
}

const dialogExtensions = SUPPORTED_DOC_EXTS.map((ext) => ext.slice(1))

export function registerDocumentIpc(): void {
  // Main OWNS the source path: the open-dialog returns an absolute path that
  // never crosses to the renderer — it's registered behind an opaque token
  // (invariant 5). An unsupported pick surfaces UNSUPPORTED_FORMAT, no provider
  // call (AC-067).
  ipcMain.handle(IPC.documentPick, async (): Promise<Result<PickedDocument | null>> => {
    const res = await dialog.showOpenDialog({
      properties: ['openFile'],
      filters: [{ name: 'Documents', extensions: dialogExtensions }],
    })
    if (res.canceled || res.filePaths.length === 0) return { ok: true, data: null }
    try {
      return { ok: true, data: registerSource(res.filePaths[0]) }
    } catch (err) {
      if (err instanceof DocumentSourceError && err.code === 'UNSUPPORTED_FORMAT') {
        return { ok: false, error: { code: 'UNSUPPORTED_FORMAT', message: 'This document format is not supported yet' } }
      }
      return { ok: false, error: { code: 'DOC_READ_FAILED', message: 'Could not open the document' } }
    }
  })

  ipcMain.handle(IPC.documentTranslate, (_e, req: unknown): Promise<Result<DocumentTranslateData>> | Result<DocumentTranslateData> => {
    if (!isDocumentTranslateRequest(req)) {
      return { ok: false, error: { code: 'INVALID_INPUT', message: 'Malformed document request' } }
    }
    return translateDocument(req)
  })

  // Main OWNS the destination path too: the save-dialog returns it (invariant 5);
  // the renderer only proposes a basename. suggestedName is reduced to a basename
  // so it can never steer the dialog to a path outside the user's choice.
  ipcMain.handle(IPC.documentSave, async (_e, req: unknown): Promise<Result<DocumentSaveData>> => {
    if (!isDocumentSaveRequest(req)) {
      return { ok: false, error: { code: 'INVALID_INPUT', message: 'Malformed save request' } }
    }
    const suggested = req.suggestedName ? basename(req.suggestedName) : undefined
    const win = BrowserWindow.getFocusedWindow()
    const res = await (win
      ? dialog.showSaveDialog(win, { defaultPath: suggested })
      : dialog.showSaveDialog({ defaultPath: suggested }))
    if (res.canceled || !res.filePath) return { ok: true, data: { saved: false, savedName: '' } }
    try {
      writeFileSync(res.filePath, req.content, 'utf-8')
      return { ok: true, data: { saved: true, savedName: basename(res.filePath) } }
    } catch {
      // Never leak the fs error/path across IPC (coding-guide.md § Errors).
      return { ok: false, error: { code: 'DOC_READ_FAILED', message: 'Could not save the document' } }
    }
  })
}
