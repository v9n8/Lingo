import type {
  ErrorCode,
  MeetingSession,
  ReportExportData,
  ReportExportRequest,
  Result,
  TranscriptLine,
  TranslateData,
  TranslateRequest,
} from '@shared/ipc'
import type { ContextId, Provider, ToneId } from '@shared/providers'
import { writeLingoText } from '../config/lingo-store'
import * as keyStore from '../config/key-store'
import { readSession } from '../config/session-store'
import { translate } from './translate'

// Render a meeting session to a Markdown report in a chosen target language
// (FR-D7, AC-095). Free of Electron/IPC types and injectable, so it is
// unit-testable with a fake translateFn/store/writer. Egress goes only through the
// existing translate service -> assertAllowlisted (AC-099 translate half); the
// consent gate runs BEFORE any translate call so no content leaves the machine
// without opt-in (AC-098). The API key stays in main (invariant 4).

const REPORTS_DIR = 'meetings/reports'

export interface ReportStorePort {
  readSession(id: string): MeetingSession
  getConsent(): boolean
  getActiveProvider(): Provider
  getPreferredModel(provider: Provider): string
  getDefaults(): { context: ContextId; tone: ToneId }
}

export type TranslateFn = (req: TranslateRequest) => Promise<Result<TranslateData>>

export interface ReportWriter {
  write(relativePath: string, content: string): void
}

function fail(code: ErrorCode, message: string): Result<ReportExportData> {
  return { ok: false, error: { code, message } }
}

/** Assemble the Markdown document. Plain text values — this is a `.md` file, never HTML (AC-100 spirit). */
export function renderReportMarkdown(
  session: MeetingSession,
  translatedSummary: string,
  translatedLines: readonly string[],
  to: string,
): string {
  const parts: string[] = [`# ${session.title}`, '', `> Language: ${to}`, '', '## Summary', '', translatedSummary, '', '## Transcript', '']
  session.lines.forEach((line, i) => {
    const speaker = line.speaker ? `**${line.speaker}:** ` : ''
    parts.push(`- ${speaker}${line.sourceText}`)
    parts.push(`  - ${translatedLines[i] ?? ''}`)
  })
  return parts.join('\n')
}

export async function runReportExport(
  req: ReportExportRequest,
  store: ReportStorePort,
  translateFn: TranslateFn,
  writer: ReportWriter,
): Promise<Result<ReportExportData>> {
  // Consent gate BEFORE any translate egress (FR-D10, AC-098).
  if (!store.getConsent()) {
    return fail('CLOUD_CONSENT_REQUIRED', 'Cloud translation consent is required')
  }

  let session: MeetingSession
  try {
    session = store.readSession(req.sessionId)
  } catch {
    return fail('SESSION_READ_FAILED', 'Could not read the meeting session')
  }

  const provider = store.getActiveProvider()
  const model = store.getPreferredModel(provider)
  const defaults = store.getDefaults()

  const translateToTarget = async (text: string): Promise<string | Result<ReportExportData>> => {
    const trimmed = text.trim()
    if (trimmed.length === 0) return ''
    const request: TranslateRequest = {
      text: trimmed,
      from: 'auto',
      to: req.to,
      context: defaults.context,
      tone: defaults.tone,
      provider,
      model,
    }
    const res = await translateFn(request)
    if (!res.ok) return { ok: false, error: res.error } // propagate the stable translate code
    return res.data.translated
  }

  const summaryOut = await translateToTarget(session.summary)
  if (typeof summaryOut !== 'string') return summaryOut

  const translatedLines: string[] = []
  for (const line of session.lines as readonly TranscriptLine[]) {
    const out = await translateToTarget(line.sourceText)
    if (typeof out !== 'string') return out
    translatedLines.push(out)
  }

  const markdown = renderReportMarkdown(session, summaryOut, translatedLines, req.to)
  const savedName = `${session.id}-${req.to}.md`
  try {
    writer.write(`${REPORTS_DIR}/${savedName}`, markdown)
  } catch {
    return fail('REPORT_EXPORT_FAILED', 'Could not write the report file')
  }
  return { ok: true, data: { savedName } }
}

/** Production store bound to the real key-store + confined session-store. */
export const productionReportStore: ReportStorePort = {
  readSession,
  getConsent: keyStore.getConsent,
  getActiveProvider: keyStore.getActiveProvider,
  getPreferredModel: keyStore.getPreferredModel,
  getDefaults: keyStore.getDefaults,
}

/** Production writer — every path confined to `.lingo` (invariant 5). */
export const productionReportWriter: ReportWriter = {
  write: writeLingoText,
}

/** Production entry — wires the real translate service, key-store and confined writer. */
export function exportMeetingReport(req: ReportExportRequest): Promise<Result<ReportExportData>> {
  return runReportExport(req, productionReportStore, translate, productionReportWriter)
}
