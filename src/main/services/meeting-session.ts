import type { ErrorCode, MeetingSession, Result, TranscriptLine } from '@shared/ipc'
import { MAX_SESSION_TITLE } from '@shared/ipc'
import * as sessionStore from '../config/session-store'

// Business rules for meeting sessions (FR-D6). Free of Electron/IPC types and
// injectable via SessionStorePort, so it is unit-testable with a fake store. The
// store owns path confinement (invariant 5); this layer owns create/rename/pin/end
// and the deterministic on-end summary, mapping fs failures to stable error codes.

export interface SessionStorePort {
  readSession(id: string): MeetingSession
  writeSession(session: MeetingSession): void
  listSessions(): MeetingSession[]
}

function fail(code: ErrorCode, message: string): Result<never> {
  return { ok: false, error: { code, message } }
}

/**
 * Deterministic best-effort summary assembled from the transcript on session-end.
 * Cloud/running-summary refinement is Part 2 (OQ-D5); Part 1 needs no provider call
 * so the field is always populated (AC-093).
 */
export function assembleSummary(lines: readonly TranscriptLine[]): string {
  const sentences = lines
    .map((l) => l.translatedText.trim() || l.sourceText.trim())
    .filter((t) => t.length > 0)
  return sentences.slice(0, 5).join(' ')
}

/** Finalize a session on meeting-end: fill an empty summary, then persist (AC-093). */
export function finalizeSession(draft: MeetingSession, store: SessionStorePort): Result<MeetingSession> {
  const session: MeetingSession = {
    ...draft,
    summary: draft.summary.trim() || assembleSummary(draft.lines),
  }
  try {
    store.writeSession(session)
    return { ok: true, data: session }
  } catch {
    return fail('SESSION_WRITE_FAILED', 'Could not save the meeting session')
  }
}

/** Rename a session and persist the change so it survives a reload (AC-094). */
export function renameSession(id: string, title: string, store: SessionStorePort): Result<MeetingSession> {
  const trimmed = title.trim()
  if (trimmed.length === 0 || trimmed.length > MAX_SESSION_TITLE) {
    return fail('INVALID_INPUT', 'Session title must be a non-empty, bounded string')
  }
  let session: MeetingSession
  try {
    session = store.readSession(id)
  } catch {
    return fail('SESSION_READ_FAILED', 'Could not read the meeting session')
  }
  const next = { ...session, title: trimmed }
  try {
    store.writeSession(next)
    return { ok: true, data: next }
  } catch {
    return fail('SESSION_WRITE_FAILED', 'Could not save the meeting session')
  }
}

/** Set the pinned flag and persist it (AC-094). */
export function setSessionPinned(id: string, pinned: boolean, store: SessionStorePort): Result<MeetingSession> {
  let session: MeetingSession
  try {
    session = store.readSession(id)
  } catch {
    return fail('SESSION_READ_FAILED', 'Could not read the meeting session')
  }
  const next = { ...session, pinned }
  try {
    store.writeSession(next)
    return { ok: true, data: next }
  } catch {
    return fail('SESSION_WRITE_FAILED', 'Could not save the meeting session')
  }
}

export function getMeetingSession(id: string, store: SessionStorePort): Result<MeetingSession> {
  try {
    return { ok: true, data: store.readSession(id) }
  } catch {
    return fail('SESSION_READ_FAILED', 'Could not read the meeting session')
  }
}

export function listMeetingSessions(store: SessionStorePort): Result<MeetingSession[]> {
  try {
    return { ok: true, data: store.listSessions() }
  } catch {
    return fail('SESSION_READ_FAILED', 'Could not list meeting sessions')
  }
}

/** Production port bound to the confined session-store. */
export const productionSessionStore: SessionStorePort = {
  readSession: sessionStore.readSession,
  writeSession: sessionStore.writeSession,
  listSessions: sessionStore.listSessions,
}
