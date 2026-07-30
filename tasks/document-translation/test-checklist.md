# Test Checklist — document-translation (Epic C — Document Translation)

> QA verdict against frozen AC-066…AC-075 (`requirements.md`). Branch `feature/document-translation`
> (commits d03ef00…9377ba3). Source of truth for verdicts: automated tests + static diff review.
> GUI-only + real-provider paths are MANUAL (headless agent shell, no window server / no real key).

## Verification loop (run THIS turn)

| Command | Result |
|---|---|
| `pnpm typecheck` | PASS — `tsc` (node) + `vue-tsc` (web), 0 errors |
| `pnpm lint` | PASS — ESLint `.ts,.vue`, 0 errors/warnings |
| `pnpm test` | PASS — **20 files, 142 tests passed** (669 ms) |
| `pnpm build` | PASS — main 48.40 kB, preload 2.87 kB, renderer built (DocumentView chunk 17.29 kB) |

Every side touched (shared / main / preload / renderer) is green.

## Per-AC verdict

| AC-ID | Verdict | Evidence |
|---|---|---|
| AC-066 | **MANUAL** (code path present + correct) | Chunk→translate→rejoin path in `src/main/services/translate-document.ts:52-115`; structure preserved by `chunk-document.ts` (tests `chunk-document.test.ts` round-trip + blank-line restore) and prompt line `prompt.ts:17`. Unit `translate-document.test.ts` "AC-066: translates each chunk, preserves structure, and reports chunkCount" passes with a fake provider. Real end-to-end pick→translate needs a display + real key → MANUAL. |
| AC-067 | **PASS** | Unsupported ext rejected at register time, no token, no provider call: `document-source.ts:40-42`; mapped to `UNSUPPORTED_FORMAT` at `translate-document.ts:44-45` and at pick in `ipc/document.ts:57-60`. Tests: `document-source.test.ts` "AC-067: rejects an unsupported extension…", `translate-document.test.ts` "AC-067: …maps to UNSUPPORTED_FORMAT". |
| AC-068 | **MANUAL** (code path present + correct) | Protected terms assembled server-side and passed as `protectedTerms` (`translate-document.ts:78,92`); prompt emits "keep these terms exactly…" `prompt.ts:18-20`. Tests: `prompt.test.ts` "AC-068: lists protected glossary terms verbatim", `translate-document.test.ts` "AC-068: passes context + user glossary terms…". Whether the provider *actually* keeps them is prompt/provider-dependent → MANUAL. |
| AC-069 | **PASS** | User glossary persisted in `.lingo/glossary.json` (`glossary-store.ts`), assembled in main, never on the IPC request — `isDocumentTranslateRequest` carries no glossary field (`ipc/document.ts:18-33`). Tests: `glossary-store.test.ts` "AC-069: an added term persists and is reloaded", `document.test.ts` "never carries a glossary field (main assembles it, AC-069)". |
| AC-070 | **PASS** | Consent gate is the **first** check, before read/network: `translate-document.ts:60-62` → `CLOUD_CONSENT_REQUIRED`. Renderer raises consent modal on that code: `use-document-translate.ts:48-49`, `DocumentView.vue:282-293`. Test: `translate-document.test.ts` "AC-070: no consent → CLOUD_CONSENT_REQUIRED without reading or calling the provider" (asserts reader + provider untouched). |
| AC-071 | **PASS** | `consentCloud` is a non-secret boolean in `ConfigShape` (`key-store.ts:28,51,120,254`); legacy files without the field read as `false` via `obj['consentCloud'] === true` (`key-store.ts:120`); write validated boolean at `ipc/settings.ts:80-83`. Tests: `key-store.test.ts` "AC-071: a legacy config (no consent field) reads as false", "setConsent persists as a non-secret boolean", "a non-boolean … coerced to false"; `settings.test.ts` "set-consent rejects a non-boolean and delegates a boolean (AC-071)". |
| AC-072 | **PASS** | Renderer never supplies a path — it holds an opaque token (`document-source.ts:7-19,40-48`). A forged/`../`/absolute value can only arrive as a token → unknown token rejected → `INVALID_INPUT` (`translate-document.ts:42-43`). Tests: `document-source.test.ts` "AC-072: an unknown/forged token is rejected as INVALID_TOKEN", `translate-document.test.ts` "AC-072: an invalid token maps to INVALID_INPUT". |
| AC-073 | **PASS** (code path) / MANUAL for the dialog round-trip | Save path is main-owned via `dialog.showSaveDialog`; renderer's `suggestedName` reduced to `basename` (`ipc/document.ts:79`); writes then returns `basename` only (`ipc/document.ts:84-87`). Static + type verified. Interactive save-dialog + re-read is GUI-only → MANUAL repro below. |
| AC-074 | **PASS** (with observation) | Every doc failure returns `{ok:false}` with a centrally-declared code (`ipc.ts:38-41`) and a generic message; `catch` blocks never leak fs path/stack (`document-source.ts:63-71`, `ipc/document.ts:88-91`, `translate-document.ts:36-50,100-108`). Tests cover read-fail→`DOC_READ_FAILED`, provider-throw→`DOC_TRANSLATE_FAILED`, malformed body→`INVALID_INPUT`. **Observation (Dev deviation #4):** a *save* write failure also maps to `DOC_READ_FAILED` — no dedicated save code was minted. AC-074 still holds (stable declared code, generic message, no leak); the code *name* is semantically read-biased but the declared comment (`ipc.ts:39` "read/write") and VN copy ("Không thể đọc hoặc ghi tệp") are worded to cover both. Flagged as a naming nit for CR, not a functional FAIL. |
| AC-075 | **PASS** | No API key in renderer/preload/shared (`grep -rniE "api[_-]?key"` → 0 secret refs); key read only inside `rotateOverKeys`/adapters, never in the `Result` envelope (`translate-document.ts:16-18,94`); outbound reuses `providerRegistry` + `assertAllowlisted`/`ALLOWED_ORIGINS` (no new host); `connect-src 'self'` and `webPreferences` untouched (`src/main/index.ts` — 0 diff vs master). |

**Summary: 7 PASS · 3 MANUAL (AC-066, AC-068, AC-073 dialog round-trip) · 0 FAIL.**

## Security invariants (8) — spot-check vs diff

1. **Context isolation / sandbox** — PASS. `src/main/index.ts` has **0 diff** vs master; `contextIsolation:true`, `sandbox:true`, `nodeIntegration:false` intact (`index.ts:47-49`).
2. **Preload allowlist** — PASS. `preload/index.ts:8-27` adds 7 named methods; still no raw `ipcRenderer` exposure, no generic `invoke(channel,…)`.
3. **Validate every IPC arg in main** — PASS. `isDocumentTranslateRequest`/`isDocumentSaveRequest` (`ipc/document.ts:18-40`), glossary term guard (`glossary.ts:40-44`, `ipc/glossary.ts:25-33`), consent strict boolean (`ipc/settings.ts:80-83`). Malformed → `INVALID_INPUT`, no crash (unit-verified).
4. **Secret in main** — PASS. Key never crosses IPC (grep clean across renderer/preload/shared; built renderer bundle has no key — it isn't in source to bundle).
5. **Path confinement** — PASS. Token model: renderer never names a path; source path main-owned (open-dialog), save path main-owned (save-dialog) with `basename` reduction; `.lingo` glossary via confined `readLingoJson/writeLingoJson`.
6. **Navigation + CSP** — PASS. `will-navigate` / `setWindowOpenHandler` / CSP `connect-src 'self'` unchanged (`index.ts` 0 diff).
7. **No SSRF** — PASS. Reuses `providerRegistry` + `ALLOWED_ORIGINS`; no new outbound host, no CSP `connect-src` change.
8. **No dynamic exec / no v-html** — PASS. Provider reply via `JSON.parse` (`prompt.ts:66-67`); result rendered as plain `<pre>{{ }}` (`DocumentView.vue:266-267`); grep for `v-html|innerHTML|eval|new Function` in renderer → only comments.

**Extra project checks:** no co-author trailer on branch commits; `config.json` gitignored (no real secret file committed); no hardcoded hex in `DocumentView.vue`; renderer has no `fetch`/`ipcRenderer`/`require` (only a comment).

## MANUAL items — repro scripts (need a display + a real provider key)

Preconditions for all: `pnpm dev`; in **Settings** add a real provider API key and enable ≥1 model; toggle **cloud consent ON**.

- **AC-066 (end-to-end document translate + structure):**
  1. Create `sample.md` with a heading, a paragraph, and a bullet list (blank-line separated).
  2. Go to `/document` → **Pick** → select `sample.md`.
  3. Choose provider/model/context/tone → **Translate**.
  4. Expect: translated text in the `<pre>` panel with headings / list markers / paragraph breaks preserved; chunk-count shown. No key or path anywhere in the UI or devtools state.

- **AC-068 (glossary kept verbatim):**
  1. Context = `it`. Create a doc containing e.g. `API`, `endpoint`, `commit`.
  2. Add a custom glossary term (e.g. a product name) in the glossary editor → translate a doc containing it.
  3. Expect: context terms and the persisted user term appear unchanged in the translation.

- **AC-073 (save round-trip via native dialog):**
  1. After a successful translate, click **Save** → native save-dialog opens with the suggested basename.
  2. Save, then reopen the written file.
  3. Expect: file exists and content matches the shown translation; UI shows only the basename (never an absolute path).

- **AC-070 negative (consent OFF):** toggle consent OFF in Settings → Translate → expect the consent modal (no provider call). (Also unit-covered.)

## Handoff to CR

- Hard gate satisfied: every AC-066…AC-075 has a verdict; verification green on all four commands this turn; **0 FAIL**.
- Follow-ups / observations for CR (non-blocking):
  - **Deviation #4 naming:** save-write failure reuses `DOC_READ_FAILED`. Functionally AC-074-compliant; consider a dedicated `DOC_SAVE_FAILED` code later for clarity. Semantic mismatch flagged, not a defect.
  - 3 MANUAL ACs (AC-066, AC-068, AC-073 dialog round-trip) require a human run with a real key on a machine with a display — repro scripts above.
