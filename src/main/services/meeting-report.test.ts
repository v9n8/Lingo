import { describe, it, expect, vi } from 'vitest'
import type { MeetingSession, Result, TranslateData, TranslateRequest } from '@shared/ipc'
import { renderReportMarkdown, runReportExport } from './meeting-report'
import type { ReportStorePort, ReportWriter } from './meeting-report'

function makeSession(overrides: Partial<MeetingSession> = {}): MeetingSession {
  return {
    id: 'sess-1',
    title: 'Standup',
    pinned: false,
    createdAt: 1000,
    lines: [
      { speaker: 'Speaker 1', sourceText: 'hello', translatedText: 'xin chào' },
      { speaker: null, sourceText: 'bye', translatedText: 'tạm biệt' },
    ],
    summary: 'a summary',
    ...overrides,
  }
}

function makeStore(overrides: Partial<ReportStorePort> = {}): ReportStorePort {
  return {
    readSession: () => makeSession(),
    getConsent: () => true,
    getActiveProvider: () => 'gemini',
    getPreferredModel: () => 'gemini-flash-latest',
    getDefaults: () => ({ context: 'general', tone: 'neutral' }),
    ...overrides,
  }
}

function fakeTranslate(prefix = 'FR:'): (req: TranslateRequest) => Promise<Result<TranslateData>> {
  return async (req) => ({
    ok: true,
    data: { translated: `${prefix}${req.text}`, from: req.from, to: req.to, detectedLanguage: 'en' },
  })
}

describe('runReportExport (AC-095)', () => {
  it('translates summary + lines to the chosen language and writes Markdown into .lingo', async () => {
    const writer: ReportWriter = { write: vi.fn() }
    const translateFn = vi.fn(fakeTranslate())
    const res = await runReportExport({ sessionId: 'sess-1', to: 'fr' }, makeStore(), translateFn, writer)
    expect(res.ok).toBe(true)
    if (res.ok) expect(res.data.savedName).toBe('sess-1-fr.md')
    // Written under the confined reports dir; content carries the translated lines.
    const [relPath, content] = (writer.write as ReturnType<typeof vi.fn>).mock.calls[0]
    expect(relPath).toBe('meetings/reports/sess-1-fr.md')
    expect(content).toContain('FR:hello')
    expect(content).toContain('FR:a summary')
    // to === 'fr' means summary + 2 lines = 3 translate calls.
    expect(translateFn).toHaveBeenCalledTimes(3)
  })
})

describe('runReportExport — consent gate (AC-098)', () => {
  it('returns CLOUD_CONSENT_REQUIRED and performs no egress when consent is off', async () => {
    const writer: ReportWriter = { write: vi.fn() }
    const translateFn = vi.fn(fakeTranslate())
    const res = await runReportExport(
      { sessionId: 'sess-1', to: 'fr' },
      makeStore({ getConsent: () => false }),
      translateFn,
      writer,
    )
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.error.code).toBe('CLOUD_CONSENT_REQUIRED')
    expect(translateFn).not.toHaveBeenCalled()
    expect(writer.write).not.toHaveBeenCalled()
  })
})

describe('runReportExport — error mapping', () => {
  it('maps a missing session to SESSION_READ_FAILED before any egress', async () => {
    const translateFn = vi.fn(fakeTranslate())
    const res = await runReportExport(
      { sessionId: 'nope', to: 'fr' },
      makeStore({
        readSession: () => {
          throw new Error('missing')
        },
      }),
      translateFn,
      { write: vi.fn() },
    )
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.error.code).toBe('SESSION_READ_FAILED')
    expect(translateFn).not.toHaveBeenCalled()
  })

  it('propagates a translate failure code', async () => {
    const translateFn = vi.fn(
      async (): Promise<Result<TranslateData>> => ({ ok: false, error: { code: 'MISSING_API_KEY', message: 'x' } }),
    )
    const res = await runReportExport({ sessionId: 'sess-1', to: 'fr' }, makeStore(), translateFn, { write: vi.fn() })
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.error.code).toBe('MISSING_API_KEY')
  })

  it('maps a writer failure to REPORT_EXPORT_FAILED', async () => {
    const writer: ReportWriter = {
      write: () => {
        throw new Error('disk full')
      },
    }
    const res = await runReportExport({ sessionId: 'sess-1', to: 'fr' }, makeStore(), vi.fn(fakeTranslate()), writer)
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.error.code).toBe('REPORT_EXPORT_FAILED')
  })
})

describe('renderReportMarkdown', () => {
  it('renders speaker labels and bilingual lines, no HTML', () => {
    const md = renderReportMarkdown(makeSession(), 'TS', ['L1', 'L2'], 'fr')
    expect(md).toContain('# Standup')
    expect(md).toContain('**Speaker 1:** hello')
    expect(md).toContain('  - L1')
    expect(md).not.toMatch(/<[a-z]/i)
  })
})
