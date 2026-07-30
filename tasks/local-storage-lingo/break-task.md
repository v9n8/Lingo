# Break-task — local-storage-lingo (INFRA `.lingo` local storage)

> Plan: `tasks/local-storage-lingo/plan.md` (APPROVED 2026-07-30). Requirements: AC-059…AC-065.
> Scope: **main process only.** No IPC / preload / renderer / shared changes (FR-LS5, AC-065).

## Tasks

- [x] **T1** — `paths.ts`: `lingoRootPath()` + confined `resolveLingoPath()` (D1-A symlink guard). Covers FR-LS1/FR-LS3/NFR-LS1 → AC-061, AC-062. Commit: `feat(main): add lingo root path + confined resolveLingoPath`. Verify: `pnpm typecheck` 0 err, `pnpm lint` 0 err.
- [x] **T2** — `config/lingo-store.ts` (NEW): `ensureLingoRoot` + `readLingoJson`/`writeLingoJson` through resolver. Covers FR-LS2/FR-LS4/FR-LS6/NFR-LS2…5 → AC-060, AC-063, AC-064. Commit: `feat(main): add confined .lingo JSON store`. Verify: `pnpm typecheck` 0 err, `pnpm lint` 0 err. No key-store/config.json import (invariant 4).
- [x] **T3** — wire `ensureLingoRoot()` into `index.ts` startup. Covers FR-LS2/NFR-LS4 → AC-059. Commit: `feat(main): ensure .lingo storage root on startup`. Verify: `pnpm typecheck`/`pnpm lint` 0 err, `pnpm build` OK (bundle affected).
- [ ] **T4** — Vitest for resolver + store (`paths.test.ts`, `lingo-store.test.ts`). Covers AC-059…AC-065. Commit: `test(main): cover confined .lingo resolver and store`

## Verification log

_(evidence appended per task)_
