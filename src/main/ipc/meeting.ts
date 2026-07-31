import { ipcMain } from 'electron'
import {
  IPC,
  MAX_SESSION_TITLE,
  MAX_TRANSCRIPT_LINES,
  MAX_TRANSCRIPT_TEXT,
  SESSION_ID_PATTERN,
} from '@shared/ipc'
import type {
  MeetingSession,
  ReportExportData,
  ReportExportRequest,
  Result,
  TranscriptLine,
} from '@shared/ipc'
import { isKnownLanguage } from '@shared/types'
import {
  finalizeSession,
  getMeetingSession,
  listMeetingSessions,
  productionSessionStore,
  renameSession,
  setSessionPinned,
} from '../services/meeting-session'
import { exportMeetingReport } from '../services/meeting-report'

// Every IPC arg is treated as hostile (invariant 3). A session id is used to derive
// the .lingo filename, so it must match a strict filename-safe charset before it
// reaches the store (defense in depth with safeJoin/resolveLingoPath, AC-096).
// Guards are exported for unit tests.

export function isSessionId(x: unknown): x is string {
  return typeof x === 'string' && SESSION_ID_PATTERN.test(x)
}

function isTitle(x: unknown): x is string {
  return typeof x === 'string' && x.trim().length > 0 && x.length <= MAX_SESSION_TITLE
}

function isTranscriptLine(x: unknown): x is TranscriptLine {
  if (!x || typeof x !== 'object') return false
  const l = x as Record<string, unknown>
  return (
    (l.speaker === null || typeof l.speaker === 'string') &&
    typeof l.sourceText === 'string' &&
    l.sourceText.length <= MAX_TRANSCRIPT_TEXT &&
    typeof l.translatedText === 'string' &&
    l.translatedText.length <= MAX_TRANSCRIPT_TEXT
  )
}

export function isMeetingSession(x: unknown): x is MeetingSession {
  if (!x || typeof x !== 'object') return false
  const s = x as Record<string, unknown>
  return (
    isSessionId(s.id) &&
    isTitle(s.title) &&
    typeof s.pinned === 'boolean' &&
    typeof s.createdAt === 'number' &&
    Number.isFinite(s.createdAt) &&
    typeof s.summary === 'string' &&
    Array.isArray(s.lines) &&
    s.lines.length <= MAX_TRANSCRIPT_LINES &&
    s.lines.every(isTranscriptLine)
  )
}

export function isReportExportRequest(x: unknown): x is ReportExportRequest {
  if (!x || typeof x !== 'object') return false
  const r = x as Record<string, unknown>
  // 'auto' is a valid translate source but never a valid report target language.
  return isSessionId(r.sessionId) && r.to !== 'auto' && isKnownLanguage(r.to)
}

function invalid<T>(message: string): Result<T> {
  return { ok: false, error: { code: 'INVALID_INPUT', message } }
}

export function registerMeetingIpc(): void {
  ipcMain.handle(IPC.meetingSessionList, (): Result<MeetingSession[]> =>
    listMeetingSessions(productionSessionStore),
  )

  ipcMain.handle(IPC.meetingSessionGet, (_e, sessionId: unknown): Result<MeetingSession> => {
    if (!isSessionId(sessionId)) return invalid('Invalid session id')
    return getMeetingSession(sessionId, productionSessionStore)
  })

  ipcMain.handle(IPC.meetingSessionRename, (_e, sessionId: unknown, title: unknown): Result<MeetingSession> => {
    if (!isSessionId(sessionId)) return invalid('Invalid session id')
    if (!isTitle(title)) return invalid('Invalid session title')
    return renameSession(sessionId, title, productionSessionStore)
  })

  ipcMain.handle(IPC.meetingSessionPin, (_e, sessionId: unknown, pinned: unknown): Result<MeetingSession> => {
    if (!isSessionId(sessionId)) return invalid('Invalid session id')
    if (typeof pinned !== 'boolean') return invalid('Invalid pinned flag')
    return setSessionPinned(sessionId, pinned, productionSessionStore)
  })

  ipcMain.handle(IPC.meetingSessionEnd, (_e, session: unknown): Result<MeetingSession> => {
    if (!isMeetingSession(session)) return invalid('Malformed meeting session')
    return finalizeSession(session, productionSessionStore)
  })

  ipcMain.handle(IPC.meetingReportExport, (_e, req: unknown): Promise<Result<ReportExportData>> | Result<ReportExportData> => {
    if (!isReportExportRequest(req)) return invalid('Malformed report export request')
    return exportMeetingReport(req)
  })
}
