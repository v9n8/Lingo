# Code Review — local-storage-lingo (INFRA `.lingo` local storage)

> Reviewed 2026-07-30. Diff range: `70146d5~1..HEAD` (T1→T4, 4 commits). Scope: main process only.
> Artifacts: requirements.md (APPROVED), plan.md (APPROVED), break-task.md, test-checklist.md (QA PASS).

## Verdict: APPROVED

Zero block findings, zero major findings. Full verification loop green this turn. AC-059…AC-065 coverage 100%. Scope held to main; no IPC/preload/renderer/shared changes.

## Verification (run this turn, repo root, pnpm)

| Command | Result |
|---------|--------|
| `pnpm typecheck` | PASS — 0 errors (tsc node + vue-tsc web) |
| `pnpm lint` | PASS — 0 errors (eslint) |
| `pnpm test` | PASS — 14 files, 96 tests (13 new: `paths.test.ts` 7, `lingo-store.test.ts` 6) |
| `pnpm build` | PASS — main/preload/renderer bundles built |

## File → task mapping (no scope creep)

| File | Task | Status |
|------|------|--------|
| `src/main/config/paths.ts` | T1 — `lingoRootPath()` + `resolveLingoPath()` (D1-A) | Mapped |
| `src/main/config/lingo-store.ts` (new) | T2 — ensure + JSON read/write | Mapped |
| `src/main/index.ts` | T3 — wire `ensureLingoRoot()` at startup | Mapped |
| `src/main/config/paths.test.ts` (new) | T4 — resolver tests | Mapped |
| `src/main/config/lingo-store.test.ts` (new) | T4 — store tests | Mapped |
| `tasks/local-storage-lingo/break-task.md` | Task artifact | Mapped |

No changes outside `src/main/config/*`, `src/main/index.ts`, and the task artifact. Confirmed empty diff for `src/preload`, `src/shared`, `src/renderer` (AC-065).

## Security invariant check (the 8)

| # | Invariant | Result |
|---|-----------|--------|
| 1 | Context isolation / sandbox / nodeIntegration | HELD — `BrowserWindow` options untouched; `index.ts` change only inserts `ensureLingoRoot()` inside `app.whenReady`, before `createWindow()`. |
| 2 | Preload allowlist fixed | HELD — `src/preload/index.ts` unchanged; no new channel/method (AC-065). |
| 3 | Validate every IPC arg | N/A — no new IPC in this slice. |
| 4 | Secret stays in main | HELD — `lingo-store.ts` imports only `node:fs`, `node:path`, `./paths`; never imports key-store or reads `config.json`. Test asserts no `config.json` under userData or `.lingo` (AC-064). No path/content logging (NFR-LS2). |
| 5 | Path confinement | HELD — `resolveLingoPath` = lexical `safeJoin` (rejects `..`/absolute) + realpath guard on the longest existing ancestor confined to `realpathSync(root)` (symlink escape rejected, D1-A). All store I/O routes through it; no raw `fs.*` with unresolved paths (AC-061, AC-062). |
| 6 | Navigation lockdown + CSP | HELD — untouched. |
| 7 | No SSRF | HELD — no network in this slice; module is local-only fs. |
| 8 | No dynamic code exec / untrusted `v-html` | HELD — none introduced. |

## Findings

| Severity | File:line | Issue | Suggested fix |
|---|---|---|---|
| (none) | — | No block/major/minor findings. | — |

## Observations (nits — non-blocking, no action required)

- `resolveLingoPath` returns the lexical `target`, not `realExisting` — intentional, because the leaf may not exist yet on write; the realpath guard validates the existing ancestor chain. Correct per D1-A.
- TOCTOU on write (resolve → mkdir/write, symlink swapped in between) and non-atomic `writeFileSync` are both correctly flagged by QA as deferred hardening for the first durability-sensitive consumer (plan R3, D3-A). Acceptable for scratch session/report data this slice.
- `readLingoJson<T>` uses `JSON.parse(...) as T` — an unavoidable JSON cast, not an `any`; runtime shape validation is the consumer's responsibility once a schema exists. Fine for a primitive.

## Type safety / layering / errors / git hygiene

- **Types:** no `any`. `writeLingoJson(data: unknown)`, generic `readLingoJson<T>`. Strict mode clean.
- **Layering:** `resolveLingoPath` is a pure path helper in `paths.ts` (reuses `safeJoin`, no re-implementation); fs I/O in `config/lingo-store.ts` follows the established `key-store.ts` precedent (documented in plan §Layering note). No Electron/IPC types in the store.
- **Errors:** functions throw typed errors; no IPC boundary in this slice, so no `{ ok, error }` envelope needed yet — forward-mapping to a central `ErrorCode` documented for the first consumer (NFR-LS5). No stack/path leak.
- **Git:** 4 Conventional Commits, imperative, scoped `(main)`; no `Co-Authored-By` trailer; no `--no-verify`. `config.json` gitignored; no secret/config/`.lingo`/`.env` tracked.

## AC-ID coverage (100%)

| AC-ID | Supported by | Verified |
|-------|-------------|----------|
| AC-059 | `index.ts` startup wiring + `lingo-store.test.ts` first-run create | PASS |
| AC-060 | `lingo-store.test.ts` idempotent re-ensure preserves content | PASS |
| AC-061 | `paths.test.ts` `..`/absolute/deep-traversal/symlink-escape rejection | PASS |
| AC-062 | `paths.test.ts` valid file + nested subdir resolve inside root | PASS |
| AC-063 | `lingo-store.test.ts` write→read round-trip (both via resolver) | PASS |
| AC-064 | `lingo-store.test.ts` no `config.json` under `.lingo`; no key-store import | PASS |
| AC-065 | Diff review — `preload`/`shared`/`renderer` empty | PASS |

AC-059 GUI smoke (`pnpm dev` visual confirm) remains a low-risk manual step, already covered automatically against a temp userData — consistent with QA's note.

## HARD-GATE

1. All artifacts present (req / plan / break / test / review) — YES
2. Zero block, zero major findings — YES
3. Verification green (typecheck + lint + test + build) this turn — YES
4. AC-ID coverage 100% (AC-059…AC-065) — YES

## PR-ready note

Ready for `/pr`. Suggested PR title: `feat(main): add confined .lingo local storage boundary`. Include in the PR verification section: the loop output above, invariant 5 (confinement incl. symlink) and invariant 4 (no secret in `.lingo`) re-checked, and the manual `pnpm dev` first-run smoke for AC-059.
