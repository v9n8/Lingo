import { clipboard } from 'electron'
import type { SelectionResult, SelectionSource } from './selection-source'

// v1 selection source (H-v1): the user performs their own Cmd+C, then triggers
// the shortcut; main reads the clipboard. Pure Electron, no native lib, no
// Accessibility permission, and nothing to restore (it only reads what the user
// put there). The native adapter (follow-up) implements ensurePermission +
// clipboard-restore against the same interface — the flow is unchanged.
export const clipboardSelectionSource: SelectionSource = {
  ensurePermission(): void {
    // No OS permission is required to read the clipboard the user just filled.
  },
  capture(): SelectionResult {
    return { text: clipboard.readText(), restore: () => {} }
  },
}
