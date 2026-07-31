# Break-task — meeting-translation (Epic D) — PART 1 ONLY

> Source: `tasks/meeting-translation/plan.md` (Part 1 = READY-FOR-DEV; Part 2 = GATED).
> Scope gate: build ONLY the non-STT slice. No STT adapter / WebSocket / getDisplayMedia /
> `meeting:audio-chunk` / `meeting:transcript` / WS allowlist / live subtitles / `scripts/stt-probe.ts` /
> `STT_FAILED`. Part-1 AC-IDs: AC-093, AC-094, AC-095, AC-096, AC-098, and the saved-content/translate
> HALVES of AC-099 + AC-100.

## Part 1 tasks

| # | Task | Status | AC | Verify |
|---|------|--------|----|--------|
| P1-T1 | Shared Part-1 contract: session/report types, error codes, `IPC` channels, `Api` methods | done | basis | typecheck + lint |
| P1-T2 | `session-store` under `.lingo/meetings` w/ path confinement + tests | done | AC-093, AC-096 | test (red→green) |
| P1-T3 | `meeting-session` service: create/rename/pin/end + summary-on-end + tests | done | AC-093, AC-094 | test |
| P1-T4 | `meeting-report` Markdown export in chosen language + tests | done | AC-095 | test |
| P1-T5 | `ipc/meeting` handlers + guards + consent gate + register + tests | done | AC-096, AC-098, AC-099(translate) | test |
| P1-T6 | Renderer view + composable + route + nav + copy (plain-text render) | done | AC-094, AC-100(saved) | typecheck + lint + build |
| P1-T7 | Manual E2E (seed session, file in `.lingo`, rename/pin persist, export MD, path-escape reject, consent-off blocks egress) | PARTIAL — automatable parts covered by unit tests; interactive UI E2E is MANUAL | AC-093/094/095/096/098 | pnpm dev + invariant re-check |

### P1-T1 — shared contract
- `src/shared/ipc.ts`: added `IPC` channels `meetingSessionList/Get/Rename/Pin/End`, `meetingReportExport`;
  `ErrorCode` += `SESSION_WRITE_FAILED`, `SESSION_READ_FAILED`, `REPORT_EXPORT_FAILED` (NOT `STT_FAILED`);
  types `TranscriptLine`, `MeetingSession`, `ReportExportRequest`, `ReportExportData`; constants
  `MAX_SESSION_TITLE`, `MAX_TRANSCRIPT_LINES`, `MAX_TRANSCRIPT_TEXT`, `SESSION_ID_PATTERN`; `Api` += the six methods.

### P1-T2 — session-store
- `src/main/config/session-store.ts` (new): CRUD for `.lingo/meetings/<id>.json`. Reuses
  `readLingoJson`/`writeLingoJson` (→ `resolveLingoPath`/`safeJoin`, AC-096). `listSessions` reads the
  confined `meetings` dir. `+session-store.test.ts` covers persist/reload (AC-093) and `..`/absolute
  escape rejection (AC-096).

### P1-T3 — meeting-session service
- `src/main/services/meeting-session.ts` (new): Electron-free, injectable `SessionStorePort`.
  `finalizeSession` (create+summary-on-end), `renameSession`, `setSessionPinned`, `listMeetingSessions`,
  `getMeetingSession`. Deterministic `assembleSummary(lines)`. Maps store failures to
  `SESSION_WRITE_FAILED`/`SESSION_READ_FAILED`. `+test` covers AC-093/AC-094.

### P1-T4 — meeting-report service
- `src/main/services/meeting-report.ts` (new): Electron-free. Consent gate (→ `CLOUD_CONSENT_REQUIRED`,
  AC-098) BEFORE any translate egress; translates each line's source + summary to the chosen language via
  the injected `TranslateFn` (existing translate service → `assertAllowlisted`, AC-099 translate half);
  renders Markdown; writes via injected confined writer (AC-095); returns basename only. `+test`.

### P1-T5 — ipc/meeting handlers
- `src/main/ipc/meeting.ts` (new) + registered in `ipc/index.ts`: six `ipcMain.handle` registrations,
  each validating every arg (invariant 3): `sessionId` (bounded, `SESSION_ID_PATTERN`, no path chars),
  `title` (bounded), `pinned` (boolean), the full `MeetingSession` shape, `to` (known non-`auto` language).
  Consent gate on export (AC-098). Production wiring mirrors `shortcut.ts` (translate service + key-store).
  `+meeting.test.ts` covers validation + consent + delegation.

### P1-T6 — renderer
- `src/renderer/src/composables/use-meeting-sessions.ts` (new): list/rename/pin/export via `window.api`;
  per-action error handling by `ErrorCode`; `needsConsent` flag on `CLOUD_CONSENT_REQUIRED`. `+test`.
- `src/renderer/src/views/MeetingView.vue` (new): session list (rename/pin), detail with bilingual
  transcript + summary rendered PLAIN TEXT (`{{ }}`, no `v-html`, AC-100 saved half), export control with
  target-language picker → `api.exportMeetingReport`.
- `src/renderer/src/lib/api.ts` + `src/preload/index.ts`: six new bridge methods (named, fixed).
- `src/renderer/src/router/index.ts` + `App.vue`: `/meeting` route + nav entry.
- `src/renderer/src/lib/copy.ts`: VN copy for the three new `ErrorCode`s + view strings.

### P1-T7 — manual E2E (PARTIAL)
- Automatable slices are covered by unit tests this turn:
  - session file written under `.lingo/meetings` + reload → `session-store.test.ts` (AC-093).
  - rename/pin persists + reflected on reload → `meeting-session.test.ts` (AC-094).
  - export Markdown into `.lingo` in chosen language → `meeting-report.test.ts` (AC-095).
  - path-escape rejected → `session-store.test.ts` + `meeting.test.ts` id guard (AC-096).
  - consent-off blocks egress → `meeting-report.test.ts` + `meeting.test.ts` (AC-098).
- MANUAL (needs a display, cannot run headless here): drive the UI in `pnpm dev` — seed a session, click
  rename/pin, export a report, confirm the file appears in `<userData>/.lingo/meetings`, and confirm the
  consent-off path surfaces the toggle. Left for QA / the user.

## Part 2 — GATED, NOT BUILT

Part 2 (live-STT slice) is blocked behind three unmet gate conditions and is intentionally absent from
this diff:

1. A provider + key with confirmed streaming-STT access, configured by the user.
2. `scripts/stt-probe.ts` passes — connects and observes streaming transcript frames with the real key.
3. Security audit of the WS-in-main design (WS host allowlist, no key to renderer, audio-chunk IPC
   validation) signed off.

Not built (would be Part 2): STT adapter/port, `wss://` WebSocket in main, `WS_ALLOWED_ORIGINS` /
`assertWsAllowlisted`, `getDisplayMedia` capture, `meeting:audio-chunk` / `meeting:transcript` channels,
live bilingual subtitles, diarization labels, running-summary cadence, `STT_FAILED` code,
`scripts/stt-probe.ts`. AC-090/091/092/097 and the STT-egress/live-render halves of AC-099/AC-100 remain
GATED (MANUAL, verified with Part 2).

## Verification evidence (full loop, this turn)

- `pnpm typecheck` → exit 0.
- `pnpm lint` → exit 0.
- `pnpm test` → **32 files, 235 tests passed** (incl. session-store 4, meeting-session 10,
  meeting-report 6, meeting IPC 8, use-meeting-sessions 5).
- `pnpm build` → exit 0 (`MeetingView` chunk emitted).
- Security invariants (IPC/preload touched) re-checked statically: preload adds only named methods (no raw
  `ipcRenderer` / generic invoke); every meeting IPC arg validated in main (id charset + safeJoin double
  guard, bounded title/transcript, known non-`auto` target); consent gate before any translate egress;
  egress only via the existing translate service → `assertAllowlisted`; key never in any meeting
  type/Result; report returns basename only; `MeetingView` renders `{{ }}` only (no `v-html`); no new
  network host; no `any`.

## Deviations from plan (with reason)

1. **Preload + renderer `api.ts` wiring landed in the P1-T1 commit** (plan grouped them under P1-T6).
   Reason: `Api` is a compile-time contract; adding its methods without implementing them in the preload
   bridge breaks `pnpm typecheck`, and the HARD-GATE requires every commit to typecheck clean. The three
   new `ERROR_TEXT` entries landed in P1-T1 for the same reason (exhaustive `Record<ErrorCode, string>`).
2. **On-end summary is assembled deterministically from the transcript** (`assembleSummary`), not via a
   provider "generate" call. Reason: no summarize/generate capability exists on the provider port (only
   translate/grammar/image/list-models); adding one would touch all three adapters + network — out of the
   non-STT Part-1 slice. AC-093 only requires the session to persist with a populated `summary`; the AI /
   running-summary refinement is explicitly Part 2 (OQ-D5). Report export DOES translate via the existing
   translate flow (AC-095/AC-099).
</content>
</invoke>
