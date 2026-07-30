# Review — document-translation (Epic C — Document Translation)

## Verdict: APPROVED

Final pre-PR gate for Epic C. All pipeline artifacts present (requirements / plan / break-task / test-checklist / review). Verification loop green **this turn**. AC-ID coverage 100% (AC-066…AC-075). Zero block findings, zero major findings. The three MANUAL ACs (AC-066, AC-068, AC-073 dialog round-trip) are provider/GUI-dependent and correctly marked MANUAL — their code paths are present and correct.

## Verification (run this turn)

| Command | Result |
|---|---|
| `pnpm typecheck` | PASS — tsc (node) + vue-tsc (web), 0 errors |
| `pnpm lint` | PASS — ESLint `.ts,.vue`, 0 errors/warnings |
| `pnpm test` | PASS — 20 files, 142 tests |
| `pnpm build` | PASS — main/preload/renderer built (DocumentView chunk 17.29 kB) |

## Findings

| Severity | File:line | Issue | Suggested fix |
|---|---|---|---|
| minor | src/main/services/document-source.ts:19,45 | The `sources` token `Map` grows unbounded — every `registerSource` adds an entry that is never evicted, so repeated picks in a long session accumulate dead absolute paths in memory. Session-scoped, no security impact (paths stay main-side), but it is a slow leak. | Evict/replace the prior token on a new pick, or cap the map size. Follow-up, not blocking. |
| minor | src/renderer/src/stores/settings.store.ts:90 | `runGlossary` sets `error.value = res.error.code` (raw code, not friendly text) and `DocumentView.vue` never renders the store's `error`, so a failed glossary add/remove (e.g. `CONFIG_WRITE_FAILED`) is silent in the UI. No AC requires surfacing it (AC-069 is about persistence), and glossary writes are local/rare. | Map through `ERROR_TEXT` for consistency and surface it in the glossary editor. Follow-up. |
| nit | src/shared/ipc.ts:39 · src/main/ipc/document.ts:90 | Deviation #4: a **save**-write failure maps to `DOC_READ_FAILED` (see call below). Semantically read-biased code name. | Optional follow-up `DOC_SAVE_FAILED` for clarity. Not blocking. |
| nit | src/renderer/src/views/DocumentView.vue:284 | Consent overlay uses `bg-black/40`. It is a Tailwind utility (not a raw hex, so the no-hardcoded-hex rule holds) but a fixed color rather than a theme token. Matches existing modal patterns in the app. | Leave as-is or route through a theme token later. |

Note: the handoff said "9 commits d03ef00…9377ba3"; the branch actually has 8 commits (d03ef00…9377ba3). Cosmetic — all 8 are Conventional Commits, one purpose each, no `Co-Authored-By`, no secret in any diff.

## Focus-area rulings (as requested)

1. **Consent gate (AC-070) — PASS, cannot be bypassed.** `runDocumentTranslation` (`translate-document.ts:60-62`) checks `store.getConsent()` as the **first** statement, before `reader.read` and before any `provider.translate`. The IPC handler (`ipc/document.ts:65-70`) does nothing but validate shape then delegate to `translateDocument`, which wires the real `getConsent`. No read or network can precede the gate. Legacy config without the flag reads as `false` (`key-store.ts:120`).

2. **Glossary server-side assembly (AC-069) — PASS.** `DocumentTranslateRequest` carries no glossary field; `isDocumentTranslateRequest` (`ipc/document.ts:18-33`) does not read one. `assembleProtectedTerms` (`translate-document.ts:31-34`) unions `GLOSSARY_BY_CONTEXT[context]` + `store.getUserGlossary()` server-side. A forged renderer payload cannot inject or strip a protected term. Persisted terms live in confined `.lingo/glossary.json`.

3. **Token model + path confinement (AC-072/073) — PASS.** Source path is main-owned (`dialog.showOpenDialog`), registered behind an opaque `randomUUID` token; the renderer never names a path. An unknown/forged token → `INVALID_TOKEN` → `INVALID_INPUT` (`translate-document.ts:42-43`, `document-source.ts:57-58`). Save path is main-owned (`dialog.showSaveDialog`); `suggestedName` is reduced to `basename` (`ipc/document.ts:79`) and only a `basename` is returned. Ext + `MAX_DOCUMENT_BYTES` re-checked on read.

4. **Deviation #4 (save failure → `DOC_READ_FAILED`) — ACCEPTABLE as-is; optional follow-up.** AC-074 requires a stable, centrally-declared code + generic message + no stack/path/secret leak. All hold: the code is declared in `ipc.ts:39` (comment worded "read/write"), the VN copy reads "Không thể đọc hoặc ghi tệp", and the catch leaks nothing (`ipc/document.ts:88-91`). The mismatch is naming only. My call: **not a blocker, not a defect** — file a follow-up to mint `DOC_SAVE_FAILED` for semantic clarity. Matches QA's read.

5. **Error envelope — PASS.** All four new codes centrally declared in `src/shared/ipc.ts:38-41`; every doc failure returns `{ ok:false, error:{ code, message } }` with a generic message; `catch` blocks in `document-source.ts`, `ipc/document.ts`, `translate-document.ts` never surface fs path/stack. Renderer switches on `error.code` (`use-document-translate.ts:48`), never string-matches.

6. **Chunking correctness — PASS.** `chunkDocument`/`rejoinDocument` (`chunk-document.ts`) are pure and re-derive the same `pack(toPieces(original))` on both sides, so `translatedParts.length === chunks.length === separators.length + 1` and boundary separators are restored verbatim (`chunk-document.ts:84-87`). Oversized single block falls back to `hardSplit` with a hard length slice — no content dropped (round-trip test covers it). Chunks translate **sequentially** (`translate-document.ts:84`) so `rotateOverKeys` state stays consistent.

7. **Commit hygiene — PASS.** 8 Conventional Commits, one purpose each, no `Co-Authored-By`, no `--no-verify`, no secret in any diff.

## Security invariants (8) — all PASS

1. Context isolation / sandbox — `src/main/index.ts` has **0 diff** vs master; window options untouched.
2. Preload allowlist — `preload/index.ts` adds 7 **named** methods; no raw `ipcRenderer`, no generic `invoke`.
3. IPC arg validation — `isDocumentTranslateRequest`/`isDocumentSaveRequest`, `isGlossaryTerm`, consent strict boolean; token re-checked against the main-side map.
4. Secret in main — key never enters the `Result` envelope; grep of renderer/preload/shared finds no key material (only the `MISSING_API_KEY` code identifier).
5. Path confinement — token model + `basename` reduction + `.lingo` confinement.
6. Navigation + CSP — `connect-src 'self'` and nav guards unchanged (index.ts 0 diff).
7. No SSRF — reuses `providerRegistry` + `ALLOWED_ORIGINS`; no new host, no CSP change.
8. No dynamic exec / no v-html — result rendered as plain `<pre>{{ }}`; `v-html`/`innerHTML`/`eval` appear only in comments.

`config.json` is gitignored; no real config/secret committed.

## AC coverage: 100%

AC-066 · AC-067 · AC-068 · AC-069 · AC-070 · AC-071 · AC-072 · AC-073 · AC-074 · AC-075 — all supported by code in the diff. AC-066 / AC-068 / AC-073 (dialog round-trip) remain MANUAL per requirements (real provider key + display).

## Next steps

- APPROVED → run `/pr` to draft the pull request. Include the MANUAL AC repro scripts (from `test-checklist.md`) and the security-invariant note in the PR body per `pull-request.md`.
- Optional follow-ups (non-blocking): `DOC_SAVE_FAILED` code (Deviation #4); token-map eviction; surface glossary write errors in the UI.
