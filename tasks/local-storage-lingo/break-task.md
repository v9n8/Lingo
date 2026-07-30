# Break-task — local-storage-lingo (INFRA `.lingo` local storage)

> Plan: `tasks/local-storage-lingo/plan.md` (APPROVED 2026-07-30). Requirements: AC-059…AC-065.
> Scope: **main process only.** No IPC / preload / renderer / shared changes (FR-LS5, AC-065).

## Tasks

- [x] **T1** — `paths.ts`: `lingoRootPath()` + confined `resolveLingoPath()` (D1-A symlink guard). Covers FR-LS1/FR-LS3/NFR-LS1 → AC-061, AC-062. Commit: `feat(main): add lingo root path + confined resolveLingoPath`. Verify: `pnpm typecheck` 0 err, `pnpm lint` 0 err.
- [x] **T2** — `config/lingo-store.ts` (NEW): `ensureLingoRoot` + `readLingoJson`/`writeLingoJson` through resolver. Covers FR-LS2/FR-LS4/FR-LS6/NFR-LS2…5 → AC-060, AC-063, AC-064. Commit: `feat(main): add confined .lingo JSON store`. Verify: `pnpm typecheck` 0 err, `pnpm lint` 0 err. No key-store/config.json import (invariant 4).
- [x] **T3** — wire `ensureLingoRoot()` into `index.ts` startup. Covers FR-LS2/NFR-LS4 → AC-059. Commit: `feat(main): ensure .lingo storage root on startup`. Verify: `pnpm typecheck`/`pnpm lint` 0 err, `pnpm build` OK (bundle affected).
- [x] **T4** — Vitest for resolver + store (`paths.test.ts`, `lingo-store.test.ts`). Covers AC-059…AC-065. Commit: `test(main): cover confined .lingo resolver and store`. Verify: full loop green.

## Verification log

Final run (this turn), all green:
- `pnpm typecheck` — 0 errors (tsc node + vue-tsc web).
- `pnpm lint` — 0 errors (eslint).
- `pnpm test` — 14 files, 96 tests passed (13 new: `paths.test.ts` 7, `lingo-store.test.ts` 6).
- `pnpm build` — succeeded (run at T3; index.ts is the only bundled change).

Security invariant re-check (fs path confinement / secret separation):
- Invariant 5 (confinement): `paths.test.ts` rejects `..`, absolute, deep traversal, and symlinked-ancestor escape; `lingo-store.test.ts` rejects traversal on write. GREEN.
- Invariant 4 (no secret in `.lingo`): `lingo-store.test.ts` asserts no `config.json` under `.lingo`; module never imports key-store. GREEN.
- Invariant 2 (allowlist unchanged / AC-065): `git diff` shows zero changes under `src/preload`, `src/shared`, `src/renderer`. GREEN.

Note: `pnpm dev` GUI smoke (visual confirm `.lingo` under userData on first run) deferred to QA — cannot launch the Electron GUI headlessly here. AC-059 first-run creation is covered by `lingo-store.test.ts` against a temp userData.

## AC coverage

| AC-ID | Covered by |
|-------|-----------|
| AC-059 | T3 startup wiring + `lingo-store.test.ts` first-run create |
| AC-060 | `lingo-store.test.ts` idempotent re-ensure preserves content |
| AC-061 | `paths.test.ts` traversal/absolute/symlink-escape rejection |
| AC-062 | `paths.test.ts` valid file + subdir resolve inside root |
| AC-063 | `lingo-store.test.ts` write→read round-trip (both via resolver) |
| AC-064 | `lingo-store.test.ts` no config.json under `.lingo`; no key-store import |
| AC-065 | `git diff` — preload/shared/renderer unchanged |
