import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { MeetingSession, ReportExportData, Result } from '@shared/ipc'

const listMeetingSessions = vi.fn<() => Promise<Result<MeetingSession[]>>>()
const getMeetingSession = vi.fn<(id: string) => Promise<Result<MeetingSession>>>()
const renameMeetingSession = vi.fn<(id: string, title: string) => Promise<Result<MeetingSession>>>()
const pinMeetingSession = vi.fn<(id: string, pinned: boolean) => Promise<Result<MeetingSession>>>()
const exportMeetingReport = vi.fn<(req: unknown) => Promise<Result<ReportExportData>>>()
vi.mock('@/lib/api', () => ({
  api: {
    listMeetingSessions: () => listMeetingSessions(),
    getMeetingSession: (id: string) => getMeetingSession(id),
    renameMeetingSession: (id: string, title: string) => renameMeetingSession(id, title),
    pinMeetingSession: (id: string, pinned: boolean) => pinMeetingSession(id, pinned),
    exportMeetingReport: (req: unknown) => exportMeetingReport(req),
  },
}))

import { useMeetingSessions } from './use-meeting-sessions'

function session(overrides: Partial<MeetingSession> = {}): MeetingSession {
  return { id: 'a', title: 'Standup', pinned: false, createdAt: 1, lines: [], summary: '', ...overrides }
}

beforeEach(() => vi.clearAllMocks())

describe('useMeetingSessions', () => {
  it('loads the session list', async () => {
    listMeetingSessions.mockResolvedValue({ ok: true, data: [session()] })
    const m = useMeetingSessions()
    await m.refresh()
    expect(m.sessions.value).toHaveLength(1)
    expect(m.error.value).toBeNull()
  })

  it('surfaces a list error as VN copy', async () => {
    listMeetingSessions.mockResolvedValue({ ok: false, error: { code: 'SESSION_READ_FAILED', message: 'x' } })
    const m = useMeetingSessions()
    await m.refresh()
    expect(m.error.value).toBeTruthy()
  })

  it('rename/pin update the local list on success (AC-094)', async () => {
    listMeetingSessions.mockResolvedValue({ ok: true, data: [session()] })
    renameMeetingSession.mockResolvedValue({ ok: true, data: session({ title: 'Sprint' }) })
    pinMeetingSession.mockResolvedValue({ ok: true, data: session({ title: 'Sprint', pinned: true }) })
    const m = useMeetingSessions()
    await m.refresh()
    await m.rename('a', 'Sprint')
    expect(m.sessions.value[0].title).toBe('Sprint')
    await m.pin('a', true)
    expect(m.sessions.value[0].pinned).toBe(true)
  })

  it('export sets the saved name on success', async () => {
    exportMeetingReport.mockResolvedValue({ ok: true, data: { savedName: 'a-fr.md' } })
    const m = useMeetingSessions()
    await m.exportReport('a', 'fr')
    expect(m.exportedName.value).toBe('a-fr.md')
    expect(m.needsConsent.value).toBe(false)
  })

  it('export flags needsConsent on CLOUD_CONSENT_REQUIRED (AC-098)', async () => {
    exportMeetingReport.mockResolvedValue({ ok: false, error: { code: 'CLOUD_CONSENT_REQUIRED', message: 'x' } })
    const m = useMeetingSessions()
    await m.exportReport('a', 'fr')
    expect(m.needsConsent.value).toBe(true)
    expect(m.exportedName.value).toBeNull()
  })
})
