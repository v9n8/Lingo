// The long-term seam for reading the current selection (Epic H, H-PORT). The
// quick-translate flow depends ONLY on this interface, so the capture strategy
// can be swapped (clipboard v1 → native follow-up) without touching the flow or
// any security touchpoint. See tasks/translate-outside-app/plan.md § SelectionSource.

/** Thrown by a source whose OS-level capture is blocked by a missing permission. */
export class AccessibilityPermissionError extends Error {
  constructor(message = 'Accessibility permission required') {
    super(message)
    this.name = 'AccessibilityPermissionError'
  }
}

export interface SelectionResult {
  text: string // '' → treated as NO_SELECTION by the flow
  /** Undo any clipboard mutation the capture made. v1 clipboard adapter: no-op. */
  restore(): void
}

export interface SelectionSource {
  /**
   * Port obligation (NFR-H6/AC-088): throw AccessibilityPermissionError when the
   * OS blocks capture. The v1 clipboard adapter needs no permission → no-op.
   */
  ensurePermission(): void
  capture(): SelectionResult
}
