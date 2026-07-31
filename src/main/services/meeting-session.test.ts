import { describe, it, expect } from 'vitest'
import type { MeetingSession } from '@shared/ipc'
import {
  assembleSummary,
  finalizeSession,
  getMeetingSession,
  listMeetingSessions,
  renameSession,
  setSessionPinned,
} from './meeting-session'
import type { SessionStorePort } from './meeting-session'

function makeSession(overrides: Partial<MeetingSession> = {}): MeetingSession {
  return {
    id: 'sess-1',
    title: 'Standup',
    pinned: false,
    createdAt: 1000,
    lines: [
      { speaker: 'Speaker 1', sourceText: 'hello', translatedText: 'xin chào' },
      { speaker: 'Speaker 2', sourceText: 'bye', translatedText: 'tạm biệt' },
    ],
    summary: '',
    ...overrides,
  }
}

function makeStore(seed: MeetingSession[] = [], overrides: Partial<SessionStorePort> = {}): SessionStorePort {
  const db = new Map(seed.map((s) => [s.id, s]))
  return {
    readSession: (id) => {
      const s = db.get(id)
      if (!s) throw new Error('not found')
      return s
    },
    writeSession: (s) => {
      db.set(s.id, s)
    },
    listSessions: () => [...db.values()],
    ...overrides,
  }
}

describe('assembleSummary', () => {
  it('joins the first lines, preferring translated text', () => {
    expect(assembleSummary(makeSession().lines)).toBe('xin chào tạm biệt')
  })
  it('is empty for a transcript with no text', () => {
    expect(assembleSummary([])).toBe('')
  })
})

describe('finalizeSession (AC-093)', () => {
  it('persists the session and fills an empty summary from the transcript', () => {
    const store = makeStore()
    const res = finalizeSession(makeSession(), store)
    expect(res.ok).toBe(true)
    if (res.ok) expect(res.data.summary).toBe('xin chào tạm biệt')
    expect(store.readSession('sess-1').summary).toBe('xin chào tạm biệt')
  })

  it('keeps a caller-supplied summary', () => {
    const res = finalizeSession(makeSession({ summary: 'manual' }), makeStore())
    expect(res.ok && res.data.summary).toBe('manual')
  })

  it('maps a write failure to SESSION_WRITE_FAILED', () => {
    const store = makeStore([], {
      writeSession: () => {
        throw new Error('disk full')
      },
    })
    const res = finalizeSession(makeSession(), store)
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.error.code).toBe('SESSION_WRITE_FAILED')
  })
})

describe('renameSession / setSessionPinned (AC-094)', () => {
  it('persists a new title reflected on reload', () => {
    const store = makeStore([makeSession()])
    const res = renameSession('sess-1', '  Sprint review  ', store)
    expect(res.ok && res.data.title).toBe('Sprint review')
    expect(store.readSession('sess-1').title).toBe('Sprint review')
  })

  it('rejects an empty title without touching the store', () => {
    const res = renameSession('sess-1', '   ', makeStore([makeSession()]))
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.error.code).toBe('INVALID_INPUT')
  })

  it('persists the pinned flag reflected on reload', () => {
    const store = makeStore([makeSession()])
    const res = setSessionPinned('sess-1', true, store)
    expect(res.ok && res.data.pinned).toBe(true)
    expect(store.readSession('sess-1').pinned).toBe(true)
  })

  it('maps a missing session to SESSION_READ_FAILED', () => {
    const res = setSessionPinned('nope', true, makeStore())
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.error.code).toBe('SESSION_READ_FAILED')
  })
})

describe('get / list', () => {
  it('returns a session and the full list', () => {
    const store = makeStore([makeSession({ id: 'a' }), makeSession({ id: 'b' })])
    expect(getMeetingSession('a', store).ok).toBe(true)
    const list = listMeetingSessions(store)
    expect(list.ok && list.data).toHaveLength(2)
  })
})
