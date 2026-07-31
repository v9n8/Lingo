import { ref } from 'vue'
import type { MeetingSession } from '@shared/ipc'
import { api } from '@/lib/api'
import { ERROR_TEXT } from '@/lib/copy'

// UI/feature logic for the meeting-session list — kept out of the component
// (layering). Talks to main only through the api bridge; maps stable error codes
// to VN text. Never fetch/ipcRenderer. Part 1 has no live capture: sessions are
// read/renamed/pinned and a report is exported in a chosen language.

export function useMeetingSessions() {
  const sessions = ref<MeetingSession[]>([])
  const selected = ref<MeetingSession | null>(null)
  const loading = ref(false)
  const error = ref<string | null>(null)
  const needsConsent = ref(false) // set when export returns CLOUD_CONSENT_REQUIRED (AC-098)
  const exportedName = ref<string | null>(null)

  function replaceLocal(session: MeetingSession): void {
    sessions.value = sessions.value.map((s) => (s.id === session.id ? session : s))
    if (selected.value?.id === session.id) selected.value = session
  }

  async function refresh(): Promise<void> {
    loading.value = true
    error.value = null
    const res = await api.listMeetingSessions()
    if (res.ok) sessions.value = res.data
    else error.value = ERROR_TEXT[res.error.code]
    loading.value = false
  }

  async function select(id: string): Promise<void> {
    error.value = null
    const res = await api.getMeetingSession(id)
    if (res.ok) selected.value = res.data
    else error.value = ERROR_TEXT[res.error.code]
  }

  async function rename(id: string, title: string): Promise<void> {
    error.value = null
    const res = await api.renameMeetingSession(id, title)
    if (res.ok) replaceLocal(res.data)
    else error.value = ERROR_TEXT[res.error.code]
  }

  async function pin(id: string, pinned: boolean): Promise<void> {
    error.value = null
    const res = await api.pinMeetingSession(id, pinned)
    if (res.ok) replaceLocal(res.data)
    else error.value = ERROR_TEXT[res.error.code]
  }

  async function exportReport(sessionId: string, to: string): Promise<void> {
    error.value = null
    needsConsent.value = false
    exportedName.value = null
    const res = await api.exportMeetingReport({ sessionId, to })
    if (res.ok) {
      exportedName.value = res.data.savedName
    } else if (res.error.code === 'CLOUD_CONSENT_REQUIRED') {
      needsConsent.value = true
    } else {
      error.value = ERROR_TEXT[res.error.code]
    }
  }

  return { sessions, selected, loading, error, needsConsent, exportedName, refresh, select, rename, pin, exportReport }
}
