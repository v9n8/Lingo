import { existsSync, readdirSync } from 'node:fs'
import type { MeetingSession } from '@shared/ipc'
import { resolveLingoPath } from './paths'
import { readLingoJson, writeLingoJson } from './lingo-store'

// Persisted meeting sessions under <userData>/.lingo/meetings/<id>.json (FR-D6,
// AC-093). Non-secret local data — the API key never lives here (invariant 4).
// Every path is derived through resolveLingoPath/safeJoin (via lingo-store), so a
// forged id can never escape the confined root (invariant 5, AC-096). The id is
// also charset-restricted at the IPC boundary; this store adds the path guard.

const MEETINGS_DIR = 'meetings'

function sessionRelPath(id: string): string {
  return `${MEETINGS_DIR}/${id}.json`
}

/** Write a session as JSON to its confined `.lingo` path. Throws if the path escapes the root. */
export function writeSession(session: MeetingSession): void {
  writeLingoJson(sessionRelPath(session.id), session)
}

/** Read a session by id. Throws on missing/corrupt file or a path that escapes the root. */
export function readSession(id: string): MeetingSession {
  return readLingoJson<MeetingSession>(sessionRelPath(id))
}

export function sessionExists(id: string): boolean {
  return existsSync(resolveLingoPath(sessionRelPath(id)))
}

/** All persisted sessions, newest first. Missing dir or a corrupt file is skipped, never thrown. */
export function listSessions(): MeetingSession[] {
  const dir = resolveLingoPath(MEETINGS_DIR)
  if (!existsSync(dir)) return []
  const sessions: MeetingSession[] = []
  for (const name of readdirSync(dir)) {
    if (!name.endsWith('.json')) continue
    try {
      sessions.push(readLingoJson<MeetingSession>(`${MEETINGS_DIR}/${name}`))
    } catch {
      // A hand-edited/corrupt file must not break listing the rest.
      continue
    }
  }
  return sessions.sort((a, b) => b.createdAt - a.createdAt)
}
