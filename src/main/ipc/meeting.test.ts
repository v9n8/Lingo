import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { MeetingSession, ReportExportData, Result } from '@shared/ipc'

const handlers = new Map<string, (...args: unknown[]) => unknown>()
vi.mock('electron', () => ({
  ipcMain: { handle: (channel: string, cb: (...a: unknown[]) => unknown) => handlers.set(channel, cb) },
  app: { getPath: () => '/tmp' },
}))

// Spy on the services so the handler test only exercises validation + delegation.
const emptySession = { ok: true, data: {} as MeetingSession } as const
const finalizeSession = vi.fn((s: MeetingSession): Result<MeetingSession> => ({ ok: true, data: s }))
const renameSession = vi.fn<(id: string, title: string) => Result<MeetingSession>>(() => emptySession)
const setSessionPinned = vi.fn<(id: string, pinned: boolean) => Result<MeetingSession>>(() => emptySession)
const getMeetingSession = vi.fn<(id: string) => Result<MeetingSession>>(() => emptySession)
const listMeetingSessions = vi.fn((): Result<MeetingSession[]> => ({ ok: true, data: [] }))
vi.mock('../services/meeting-session', () => ({
  productionSessionStore: {},
  finalizeSession: (s: MeetingSession) => finalizeSession(s),
  renameSession: (id: string, title: string) => renameSession(id, title),
  setSessionPinned: (id: string, pinned: boolean) => setSessionPinned(id, pinned),
  getMeetingSession: (id: string) => getMeetingSession(id),
  listMeetingSessions: () => listMeetingSessions(),
}))

const exportMeetingReport = vi.fn(
  async (): Promise<Result<ReportExportData>> => ({ ok: true, data: { savedName: 'sess-1-fr.md' } }),
)
vi.mock('../services/meeting-report', () => ({
  exportMeetingReport: () => exportMeetingReport(),
}))

import { registerMeetingIpc, isMeetingSession, isReportExportRequest, isSessionId } from './meeting'
import { IPC } from '@shared/ipc'

function invoke(channel: string, ...args: unknown[]): unknown {
  return handlers.get(channel)!(null, ...args)
}

function validSession(overrides: Partial<MeetingSession> = {}): MeetingSession {
  return {
    id: 'sess-1',
    title: 'Standup',
    pinned: false,
    createdAt: 1000,
    lines: [{ speaker: 'Speaker 1', sourceText: 'hi', translatedText: 'chào' }],
    summary: 's',
    ...overrides,
  }
}

beforeEach(() => {
  handlers.clear()
  vi.clearAllMocks()
  registerMeetingIpc()
})

describe('meeting IPC — session id guard (AC-096, invariant 3)', () => {
  it('accepts a filename-safe id and rejects path characters', () => {
    expect(isSessionId('abc-123_XYZ')).toBe(true)
    expect(isSessionId('../evil')).toBe(false)
    expect(isSessionId('a/b')).toBe(false)
    expect(isSessionId('a.b')).toBe(false)
    expect(isSessionId('')).toBe(false)
    expect(isSessionId(123)).toBe(false)
  })

  it('get/rename/pin reject a forged id without delegating', () => {
    expect((invoke(IPC.meetingSessionGet, '../evil') as Result<unknown>).ok).toBe(false)
    expect((invoke(IPC.meetingSessionRename, 'a/b', 'x') as Result<unknown>).ok).toBe(false)
    expect((invoke(IPC.meetingSessionPin, 'a.b', true) as Result<unknown>).ok).toBe(false)
    expect(getMeetingSession).not.toHaveBeenCalled()
    expect(renameSession).not.toHaveBeenCalled()
    expect(setSessionPinned).not.toHaveBeenCalled()
  })
})

describe('meeting IPC — session shape guard', () => {
  it('validates a well-formed session and rejects malformed ones', () => {
    expect(isMeetingSession(validSession())).toBe(true)
    expect(isMeetingSession(validSession({ id: '../x' }))).toBe(false)
    expect(isMeetingSession(validSession({ title: '   ' }))).toBe(false)
    expect(isMeetingSession({ ...validSession(), pinned: 'yes' })).toBe(false)
    expect(isMeetingSession({ ...validSession(), lines: [{ sourceText: 1 }] })).toBe(false)
  })

  it('end delegates a valid session and rejects a malformed one', () => {
    expect((invoke(IPC.meetingSessionEnd, validSession()) as Result<unknown>).ok).toBe(true)
    expect(finalizeSession).toHaveBeenCalledTimes(1)
    expect((invoke(IPC.meetingSessionEnd, { id: 'x' }) as Result<unknown>).ok).toBe(false)
    expect(finalizeSession).toHaveBeenCalledTimes(1)
  })

  it('rename rejects an over-long / empty title without delegating', () => {
    expect((invoke(IPC.meetingSessionRename, 'sess-1', '   ') as Result<unknown>).ok).toBe(false)
    expect((invoke(IPC.meetingSessionRename, 'sess-1', 'x'.repeat(201)) as Result<unknown>).ok).toBe(false)
    expect(renameSession).not.toHaveBeenCalled()
    expect((invoke(IPC.meetingSessionRename, 'sess-1', 'Sprint') as Result<unknown>).ok).toBe(true)
    expect(renameSession).toHaveBeenCalledWith('sess-1', 'Sprint')
  })

  it('pin rejects a non-boolean flag without delegating', () => {
    expect((invoke(IPC.meetingSessionPin, 'sess-1', 'true') as Result<unknown>).ok).toBe(false)
    expect(setSessionPinned).not.toHaveBeenCalled()
  })
})

describe('meeting IPC — report export request guard', () => {
  it('requires a valid id and a known non-auto target language', () => {
    expect(isReportExportRequest({ sessionId: 'sess-1', to: 'fr' })).toBe(true)
    expect(isReportExportRequest({ sessionId: 'sess-1', to: 'auto' })).toBe(false)
    expect(isReportExportRequest({ sessionId: 'sess-1', to: 'zz' })).toBe(false)
    expect(isReportExportRequest({ sessionId: '../x', to: 'fr' })).toBe(false)
  })

  it('delegates a valid export and rejects a malformed one', async () => {
    const res = (await invoke(IPC.meetingReportExport, { sessionId: 'sess-1', to: 'fr' })) as Result<ReportExportData>
    expect(res.ok).toBe(true)
    expect(exportMeetingReport).toHaveBeenCalledTimes(1)
    expect((invoke(IPC.meetingReportExport, { sessionId: 'sess-1', to: 'auto' }) as Result<unknown>).ok).toBe(false)
    expect(exportMeetingReport).toHaveBeenCalledTimes(1)
  })
})
