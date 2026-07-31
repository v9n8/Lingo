import type { Result, TranslateData, TranslateRequest } from '@shared/ipc'
import { MAX_TRANSLATE_TEXT } from '@shared/ipc'
import type { ContextId, Provider, ToneId } from '@shared/providers'
import { AccessibilityPermissionError } from './selection/selection-source'
import type { SelectionSource } from './selection/selection-source'

// Epic H quick-translate flow. Free of Electron/BrowserWindow types: the source
// and the translate function are injected, so it is unit-testable and the popup
// window is driven by the caller (main/shortcut.ts). Order of gates is
// deliberate — no provider call until every check passes (AC-085/AC-089).

/** The persisted state the flow reads. Satisfied structurally by key-store. */
export interface QuickTranslateStore {
  getConsent(): boolean
  getSelectionLangs(): { from: string; to: string }
  getDefaults(): { context: ContextId; tone: ToneId }
  getActiveProvider(): Provider
  getPreferredModel(provider: Provider): string
}

export type TranslateFn = (req: TranslateRequest) => Promise<Result<TranslateData>>

export async function runQuickTranslate(
  source: SelectionSource,
  translateFn: TranslateFn,
  store: QuickTranslateStore,
): Promise<Result<TranslateData>> {
  try {
    source.ensurePermission()
  } catch (err) {
    if (err instanceof AccessibilityPermissionError) {
      return { ok: false, error: { code: 'ACCESSIBILITY_PERMISSION_REQUIRED', message: 'Accessibility permission required' } }
    }
    throw err
  }

  const selection = source.capture()
  try {
    const text = selection.text.trim()
    if (text.length === 0) {
      return { ok: false, error: { code: 'NO_SELECTION', message: 'No text selected' } }
    }
    // The flow bypasses the translate:run IPC guard, so re-apply its size cap here
    // (invariant 3) before any provider call.
    if (text.length > MAX_TRANSLATE_TEXT) {
      return { ok: false, error: { code: 'INVALID_INPUT', message: 'Selection is too long' } }
    }
    // Consent gate before egress (FR-H8): no selection leaves the machine unless opted in.
    if (!store.getConsent()) {
      return { ok: false, error: { code: 'CLOUD_CONSENT_REQUIRED', message: 'Cloud consent required' } }
    }

    const langs = store.getSelectionLangs()
    const defaults = store.getDefaults()
    const provider = store.getActiveProvider()
    const req: TranslateRequest = {
      text,
      from: langs.from,
      to: langs.to,
      context: defaults.context,
      tone: defaults.tone,
      provider,
      model: store.getPreferredModel(provider),
    }
    return await translateFn(req)
  } finally {
    // Undo any clipboard mutation the source made (NFR-H8; v1: no-op).
    selection.restore()
  }
}
