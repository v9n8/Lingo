import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { MeetingSession } from '@shared/ipc'

// Real temp userData so the confined .lingo store hits a real filesystem (no electron).
const state = vi.hoisted(() => ({ userData: '' }))
vi.mock('electron', () => ({ app: { getPath: () => state.userData } }))

import { ensureLingoRoot } from './lingo-store'
import { listSessions, readSession, sessionExists, writeSession } from './session-store'

function makeSession(overrides: Partial<MeetingSession> = {}): MeetingSession {
  return {
    id: 'sess-1',
    title: 'Standup',
    pinned: false,
    createdAt: 1000,
    lines: [{ speaker: 'Speaker 1', sourceText: 'hello', translatedText: 'xin chào' }],
    summary: 'a short summary',
    ...overrides,
  }
}

beforeEach(() => {
  state.userData = mkdtempSync(join(tmpdir(), 'v9n8-session-'))
  ensureLingoRoot()
})
afterEach(() => rmSync(state.userData, { recursive: true, force: true }))

describe('session-store (AC-093 — persist session in .lingo)', () => {
  it('writes a session and reloads it with transcript + summary', () => {
    const session = makeSession()
    writeSession(session)
    expect(sessionExists('sess-1')).toBe(true)
    expect(readSession('sess-1')).toEqual(session)
  })

  it('lists sessions newest-first and returns [] before any write', () => {
    expect(listSessions()).toEqual([])
    writeSession(makeSession({ id: 'a', createdAt: 1 }))
    writeSession(makeSession({ id: 'b', createdAt: 2 }))
    expect(listSessions().map((s) => s.id)).toEqual(['b', 'a'])
  })
})

describe('session-store (AC-096 — path confinement)', () => {
  it('rejects an id that escapes the .lingo root via ..', () => {
    expect(() => writeSession(makeSession({ id: '../../evil' }))).toThrow()
    expect(() => readSession('../../evil')).toThrow()
  })

  it('rejects an absolute-path id', () => {
    expect(() => readSession('/etc/passwd')).toThrow()
  })
})
