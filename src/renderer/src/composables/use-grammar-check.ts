import { ref } from 'vue'
import type { GrammarIssue, GrammarRequest, GrammarResult } from '@shared/ipc'
import { api } from '@/lib/api'
import { ERROR_TEXT } from '@/lib/copy'

// Owns the grammar state + apply logic for ONE box. The view instantiates it
// twice (input + output) so the two panels stay independent (DI-3, AC-047).
// Apply helpers are pure string ops the view feeds the current box text into.
export function useGrammarCheck() {
  const result = ref<GrammarResult | null>(null)
  const issues = ref<GrammarIssue[]>([])
  const error = ref<string | null>(null)
  const loading = ref(false)

  async function check(req: GrammarRequest): Promise<void> {
    loading.value = true
    error.value = null
    result.value = null
    issues.value = []
    const res = await api.checkGrammar(req)
    loading.value = false
    if (res.ok) {
      result.value = res.data
      issues.value = res.data.issues
    } else {
      error.value = ERROR_TEXT[res.error.code]
    }
  }

  // AC-048: whole-box replacement — the corrected text stands on its own.
  function applyAll(): string | null {
    return result.value?.correctedText ?? null
  }

  function hasSegment(issue: GrammarIssue, currentText: string): boolean {
    return currentText.includes(issue.segment)
  }

  // AC-049 / D2: replace only the FIRST occurrence of the segment. indexOf+slice
  // (not String.replace) so `$` in the suggestion is inserted literally and a
  // duplicate segment elsewhere is left untouched.
  function applyOne(issue: GrammarIssue, currentText: string): string {
    const at = currentText.indexOf(issue.segment)
    if (at === -1) return currentText
    return currentText.slice(0, at) + issue.suggestion + currentText.slice(at + issue.segment.length)
  }

  function reset(): void {
    result.value = null
    issues.value = []
    error.value = null
    loading.value = false
  }

  return { result, issues, error, loading, check, applyAll, applyOne, hasSegment, reset }
}
