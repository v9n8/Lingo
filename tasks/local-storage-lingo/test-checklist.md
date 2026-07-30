# Test Checklist — local-storage-lingo (INFRA `.lingo` local storage)

> QA verdict pass — 2026-07-30. AC-059…AC-065 verified against `requirements.md` + `plan.md`.
> Scope: main process only. No IPC/preload/renderer/shared changes in this slice.
> Commits verified: 70146d5, f47b0dd, 241f235, 10faec3.

## Verification loop (this turn, repo root, pnpm)

| Command | Result |
|---------|--------|
| `pnpm typecheck` | PASS — 0 errors (tsc node + vue-tsc web) |
| `pnpm lint` | PASS — 0 errors (eslint) |
| `pnpm test` | PASS — 14 files, 96 tests (13 new: `paths.test.ts` 7, `lingo-store.test.ts` 6) |
| `pnpm build` | PASS — main/preload/renderer bundles built (index.ts is the only bundled change) |

All sides touched (main only) are green.

## Per-AC verdicts

| AC-ID | Verdict | Evidence |
|-------|---------|----------|
| AC-059 | PASS | First-run creates `<userData>/.lingo`. `lingo-store.test.ts` "first run creates" asserts root absent→present against a temp userData. Startup wiring verified: `index.ts:79` calls `ensureLingoRoot()` inside `app.whenReady`, before `registerIpc()`/`createWindow()` (correct order so root exists before any resolve). GUI smoke = MANUAL (see below). |
| AC-060 | PASS | `lingo-store.test.ts` "idempotent — re-ensure preserves existing content": writes `keep.json`, re-runs `ensureLingoRoot()`, content intact. `mkdirSync({recursive:true})` is a no-op when present (no clobber). |
| AC-061 | PASS | `paths.test.ts` rejects `../config.json`, absolute `/etc/passwd`, deep traversal `a/../../b`, and a real symlinked-ancestor escape (`link/escape.json` via a symlink pointing outside root). Verbose run confirms the symlink case executed on macOS (not skipped). `lingo-store.test.ts` also rejects traversal on write. Guard = lexical `safeJoin` + `realpath` on longest existing ancestor confined to `realpathSync(root)`. |
| AC-062 | PASS | `paths.test.ts` valid cases: plain `session.json` and nested `reports/2026/r.json` resolve to paths inside root (leaf need not exist). |
| AC-063 | PASS | `lingo-store.test.ts` round-trips `write→read` for a nested object, and a subdir write (`sessions/s1.json`) creating confined parent dirs. Both `readLingoJson`/`writeLingoJson` route through `resolveLingoPath` (verified in source). |
| AC-064 | PASS | Invariant 4. `lingo-store.ts` imports only `node:fs`, `node:path`, and `./paths` (`lingoRootPath`, `resolveLingoPath`) — no `key-store`, no `configFilePath`, never reads `config.json`. `lingo-store.test.ts` asserts no `config.json` is created under userData or `.lingo`. `grep -niE "api[_-]?key"` in the module finds only the "NOT stored here" comment, no key value. |
| AC-065 | PASS | Invariant 2. `git diff 70146d5~1..HEAD -- src/preload src/shared src/renderer` = empty. Only `src/main/config/*` and `src/main/index.ts` changed. Preload allowlist and IPC contract unchanged; no new channel/method. |

## Security invariant spot-check

- **Invariant 5 (path confinement)** — HELD. Lexical `safeJoin` rejects `..`/absolute/empty; `realpath` guard rejects symlinked-ancestor escape (test-proven on macOS). `resolveLingoPath` returns the lexical target and both store fns go through it — no raw `fs.*` with unresolved paths.
- **Invariant 4 (secret in main only)** — HELD. `.lingo` store never touches the API key / `config.json`; key stays in `key-store` → `config.json`. No path/content logging in the module (NFR-LS2).
- **Invariant 2 (preload allowlist)** — HELD. No preload/shared/renderer diff; attack surface unchanged.
- **Config secrecy** — `config.json` is gitignored (`.gitignore:7`). No real config/`.env`/`.lingo` committed (`git ls-files` clean). No renderer references to secrets.
- **Layering** — renderer has no direct `ipcRenderer`/`fetch`/`node:` imports (grep clean). fs stays in `config/`. No co-author trailer in the 4 commits.

## MANUAL-only paths

- **AC-059 GUI smoke** (`pnpm dev` — visually confirm `.lingo` appears under the real userData on first launch and the app window opens clean). Not runnable headless in this session. Repro: delete `<userData>/.lingo`, run `pnpm dev`, confirm the app starts without error and `.lingo` is (re)created. Automated first-run coverage already PASS via `lingo-store.test.ts` against a temp userData, so this is a low-risk visual confirmation.

## Gaps / notes (non-blocking)

- **TOCTOU on write** — `resolveLingoPath` validates confinement, then `writeLingoJson` does `mkdir -p`/write; a symlink swapped between resolve and write is a theoretical race. Out of scope for this slice (no IPC/renderer input yet); flag for the first consumer.
- **Non-atomic write (D3-A)** — a crash mid-`writeFileSync` can truncate one file. Accepted this slice; temp+rename hardening deferred to the durability-sensitive consumer.

## HARD-GATE

1. Every AC-ID (AC-059…AC-065) has a verdict — PASS x7 (AC-059 GUI smoke MANUAL, covered by unit test). ✅
2. Verification green for the side touched (main). ✅
3. No FAIL remains. ✅

**Feature READY for CR.**
