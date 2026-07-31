import { globalShortcut } from 'electron'
import type { PopupState } from '@shared/ipc'
import * as keyStore from './config/key-store'
import { clipboardSelectionSource } from './services/selection/clipboard-selection-source'
import { runQuickTranslate } from './services/quick-translate'
import { translate } from './services/translate'
import { showPopupNearCursor, updatePopup } from './popup-window'

// Owns the global selection shortcut (FR-H1/H6). The accelerator is untrusted
// renderer input, so it is validated by a strict allowlist regex AND by
// globalShortcut.register succeeding before it takes effect (invariant 3,
// AC-086). Only ONE binding is ever live; the old one is kept on failure.

const MODIFIER = '(?:CommandOrControl|CmdOrCtrl|Command|Cmd|Control|Ctrl|Alt|Option|AltGr|Shift|Super|Meta)'
const KEY =
  '(?:[A-Za-z0-9]|F(?:[1-9]|1[0-9]|2[0-4])|Space|Tab|Backspace|Delete|Insert|Return|Enter|Up|Down|Left|Right|Home|End|PageUp|PageDown|Escape|Esc|Plus|numdec|numadd|numsub|nummult|numdiv)'
// At least one modifier + exactly one key. Bare keys and junk are rejected.
const ACCELERATOR = new RegExp(`^(?:${MODIFIER}\\+)+${KEY}$`)

let currentAccel: string | null = null

export function isValidAccelerator(accel: string): boolean {
  return ACCELERATOR.test(accel)
}

async function onTrigger(): Promise<void> {
  showPopupNearCursor({ status: 'loading' })
  const result = await runQuickTranslate(clipboardSelectionSource, translate, keyStore)
  const state: PopupState = result.ok
    ? { status: 'done', translated: result.data.translated, detectedLanguage: result.data.detectedLanguage }
    : { status: 'error', code: result.error.code }
  updatePopup(state)
}

function bind(accel: string): boolean {
  return globalShortcut.register(accel, () => void onTrigger())
}

/** Register the persisted shortcut at startup. Invalid/taken → nothing bound. */
export function registerSelectionShortcut(accel: string): boolean {
  if (!isValidAccelerator(accel)) return false
  const ok = bind(accel)
  if (ok) currentAccel = accel
  return ok
}

/**
 * Swap to a new accelerator (FR-H6). On any failure the previous binding is
 * restored so the feature never silently loses its shortcut (AC-086).
 */
export function reregister(newAccel: string): boolean {
  if (!isValidAccelerator(newAccel)) return false
  const previous = currentAccel
  if (previous) globalShortcut.unregister(previous)
  if (bind(newAccel)) {
    currentAccel = newAccel
    return true
  }
  if (previous) bind(previous) // keep the old binding on failure
  return false
}
