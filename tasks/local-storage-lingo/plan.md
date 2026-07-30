# Plan — local-storage-lingo (INFRA `.lingo` local storage)

> STATUS: **APPROVED — 2026-07-30.** Requirements frozen & APPROVED — `tasks/local-storage-lingo/requirements.md` (AC-059…AC-065).
> Design decisions locked by user 2026-07-30: **D1-A / D2-A / D3-A** (see §Design decisions).
> Scope: **main process only.** No IPC / preload / renderer / shared-contract changes in this slice (FR-LS5, AC-065).

## Goal

Stand up a security-vetted local storage boundary under `app.getPath('userData')/.lingo`, so future epics (C output, D session/report, IDEA-6 history) reuse one confined read/write primitive instead of each re-resolving paths. Three primitives only: **root + ensure**, **confined path resolver**, **confined JSON read/write**. Everything runs in main; the renderer supplies no path in this slice (no IPC yet).

## Design decisions (locked A/A/A)

- **D1-A — symlink-safe resolver.** `resolveLingoPath(rel)` = lexical `safeJoin(lingoRoot, rel)` **then** a `realpath` guard: resolve symlinks on the **longest existing ancestor** of the target and confirm the real path is still inside `realpathSync(lingoRoot)`. Handles the not-yet-created target case (realpath the existing prefix, not the leaf). Satisfies invariant 5 + AC-061 (symlink escape rejected), not just lexical `..`/absolute.
- **D2-A — module layout.** Path primitives live in `paths.ts` next to `safeJoin`; fs I/O lives in a new `config/lingo-store.ts` mirroring `key-store.ts`.
- **D3-A — write behavior.** `writeLingoJson` creates the **confined** parent dir (`mkdir -p` on the resolved path's parent) then `writeFileSync`. Atomic temp-file + rename is **deferred hardening** (noted, not built — YAGNI, no durability consumer yet).

## Architecture delta

Main-only. No new process boundary, no data leaving the machine, no network.

```
renderer (untrusted)  — UNCHANGED (no new window.api.* call)
preload (allowlist)   — UNCHANGED (invariant 2 held; AC-065)
shared/ipc.ts         — UNCHANGED (no channel, no Result type this slice)
main/
  index.ts            — + ensureLingoRoot() call after app.whenReady (FR-LS2)
  config/paths.ts     — + lingoRootPath(), + resolveLingoPath()   (FR-LS1, FR-LS3)
  config/lingo-store.ts  (NEW) — ensureLingoRoot/readLingoJson/writeLingoJson (FR-LS2, FR-LS4)
```

Layering note: `key-store.ts` already touches fs directly inside `config/` (see `key-store.ts:1,100,124`); `lingo-store.ts` follows the same accepted pattern for local config/storage rather than introducing an `adapters/` edge. `resolveLingoPath` stays a pure path helper in `paths.ts` (no fs beyond `realpath`, alongside `safeJoin`).

## Affected files

### main
- `src/main/config/paths.ts` (existing, `:14-21` `safeJoin` reused) — **edit**: add `lingoRootPath()` and `resolveLingoPath(relativePath)`.
- `src/main/config/lingo-store.ts` — **new**: `ensureLingoRoot()`, `readLingoJson<T>()`, `writeLingoJson()`.
- `src/main/index.ts` (existing, `:73` `app.whenReady().then`) — **edit**: call `ensureLingoRoot()` at startup (see hookpoint below).

### preload / renderer / shared
- **None.** Deliberately unchanged (FR-LS5, NFR-LS6, AC-065).

### tests (new)
- `src/main/config/paths.test.ts` — **new**: `resolveLingoPath` traversal/symlink/valid cases (AC-061, AC-062).
- `src/main/config/lingo-store.test.ts` — **new**: ensure idempotency, JSON round-trip, secret separation (AC-059, AC-060, AC-063, AC-064).

## IPC contract changes

**None.** No channel name, no request/response type, no preload method, no `Result<T>` code added in this slice (FR-LS5). Documented forward note only: when the **first consumer** (Epic C/D) adds IPC, it maps store failures to a new centrally-declared `ErrorCode` in `src/shared/ipc.ts:21-30` — proposed name `LINGO_IO_FAILED` (path rejection may reuse `INVALID_INPUT`). TL confirms names at that time; **not created now** (NFR-LS5).

## Design sketch (pseudocode — Dev writes real code)

`paths.ts` additions:
```
lingoRootPath(): string
  return join(app.getPath('userData'), '.lingo')          // FR-LS1 — single source

resolveLingoPath(relativePath: string): string
  const root = lingoRootPath()
  const target = safeJoin(root, relativePath)              // lexical: rejects .. / absolute (invariant 5)
  // D1-A symlink guard: realpath the longest EXISTING ancestor (target leaf may not exist yet on write)
  const realRoot = realpathSync(root)                      // root exists after ensureLingoRoot
  const realExisting = realpathSync(longestExistingAncestor(target))
  const rel = relative(realRoot, realExisting)
  if (rel !== '' && (rel.startsWith('..') || isAbsolute(rel))) throw Error('path escapes .lingo root')
  return target
```

`lingo-store.ts`:
```
ensureLingoRoot(): void                                   // FR-LS2, idempotent, no clobber
  mkdirSync(lingoRootPath(), { recursive: true })         // recursive => no-op if present (AC-060)

readLingoJson<T>(relativePath): T                         // FR-LS4 — goes through resolveLingoPath
  const p = resolveLingoPath(relativePath)
  return JSON.parse(readFileSync(p, 'utf-8')) as T         // throws typed on missing/corrupt (NFR-LS5)

writeLingoJson(relativePath, data): void                  // FR-LS4 + D3-A
  const p = resolveLingoPath(relativePath)
  mkdirSync(dirname(p), { recursive: true })              // confined parent — dirname of a resolved path
  writeFileSync(p, JSON.stringify(data, null, 2))         // atomic write deferred (D3-A note)
```

Notes:
- `ensureLingoRoot()` must run **before** any `resolveLingoPath` call, because the guard does `realpathSync(root)` (root must exist). Startup hookpoint guarantees this order.
- No API key touches this module — it imports nothing from `key-store.ts` and never reads `config.json` (FR-LS6, AC-064). No absolute path or content is logged (NFR-LS2).

## Hookpoint — ensure `.lingo` at startup

`src/main/index.ts`, inside `app.whenReady().then(() => { … })` (currently `:73-93`). Add the ensure call at the top of the callback, before `registerIpc()` / `createWindow()`:

```
app.whenReady().then(() => {
  electronApp.setAppUserModelId('com.v9n8lingo.app')
  ensureLingoRoot()            // NEW (FR-LS2) — create .lingo idempotently before anything reads it
  session.defaultSession.webRequest.onHeadersReceived(...)   // unchanged
  ...
  registerIpc()
  createWindow()
})
```

Rationale: `app.whenReady` guarantees `app.getPath('userData')` is valid; placing it before `createWindow` means the storage boundary exists before any future consumer could touch it. First-run creates it; re-launch is a no-op (AC-059/AC-060).

## Task breakdown (ordered, ~1 commit each)

1. **T1 — `paths.ts`: `lingoRootPath()` + `resolveLingoPath()` (D1-A).**
   Add root-path helper and the symlink-safe resolver on top of `safeJoin`. No fs writes; `realpath` guard only.
   Covers: FR-LS1, FR-LS3, NFR-LS1 → AC-061, AC-062.
   Commit: `feat(main): add lingo root path + confined resolveLingoPath`

2. **T2 — `config/lingo-store.ts`: ensure + JSON read/write (D2-A/D3-A).**
   New module mirroring `key-store.ts`; `ensureLingoRoot` (idempotent), `readLingoJson`/`writeLingoJson` through `resolveLingoPath`, `mkdir -p` confined parent on write. No key access.
   Covers: FR-LS2, FR-LS4, FR-LS6, NFR-LS3, NFR-LS4, NFR-LS5, NFR-LS2 → AC-060, AC-063, AC-064.
   Commit: `feat(main): add confined .lingo JSON store`

3. **T3 — wire `ensureLingoRoot()` into startup.**
   Call it in `index.ts` after `app.whenReady`, before `createWindow`.
   Covers: FR-LS2, NFR-LS4 → AC-059.
   Commit: `feat(main): ensure .lingo storage root on startup`

4. **T4 — unit tests (Vitest) for resolver + store.**
   `paths.test.ts` (traversal `..`, absolute, symlink-escape rejection, valid file + subdir) and `lingo-store.test.ts` (ensure idempotency incl. pre-existing content preserved, JSON round-trip via temp userData, no key read/write). Assert preload/ipc surface unchanged via diff/review for AC-065.
   Covers verification for → AC-059, AC-060, AC-061, AC-062, AC-063, AC-064, AC-065.
   Commit: `test(main): cover confined .lingo resolver and store`

> T1→T2→T3 have a natural dependency order (T2 uses T1; T3 uses T2). T4 can follow or interleave. QA owns the AC verification pass; T4 provides the automated evidence.

## Verification (per verification-loop.md)

Shared boundary is not touched, but main changed → run: `pnpm typecheck && pnpm lint && pnpm test`, plus `pnpm dev` smoke to confirm `.lingo` appears under userData on first run and app starts clean (AC-059). Security-sensitive (fs path confinement) → re-check invariant 5 (confinement holds, symlink rejected) and invariant 4 (no key in `.lingo`) after the loop.

## Risks / open questions

- **R1 — `realpath` on a non-existent target throws.** Mitigated by realpathing the longest *existing* ancestor, not the leaf. Dev must implement the ancestor walk carefully (root always exists post-ensure). Covered by AC-061/AC-062 tests.
- **R2 — cross-platform symlink test.** Symlink creation in tests differs on Windows (may need privilege). Test should create the symlink in a temp dir and skip/guard gracefully if the OS forbids it, without weakening the runtime guard.
- **R3 — non-atomic write (D3-A).** A crash mid-`writeFileSync` can truncate one file. Accepted for scratch session/report data this slice; flagged as deferred hardening (temp+rename) for the durability-sensitive consumer.
- No blocking open questions (requirements §Open questions: none for this slice).

## Definition of Done — AC-ID coverage

| AC-ID | Requirement | Task(s) | Verification |
|-------|-------------|---------|--------------|
| AC-059 | First-run creates `.lingo` under userData; app starts clean | T3 (+T2 ensure) | `pnpm dev` userData check + `lingo-store.test.ts` (temp userData) |
| AC-060 | Ensure idempotent; existing dir/content not clobbered | T2, T4 | `lingo-store.test.ts` — re-ensure preserves pre-seeded file |
| AC-061 | `resolveLingoPath` rejects `..` / absolute / symlink escape | T1, T4 | `paths.test.ts` traversal + symlink-escape cases |
| AC-062 | Valid relative path/subdir resolves inside `.lingo` | T1, T4 | `paths.test.ts` valid file + subdir cases |
| AC-063 | JSON round-trip via `write`→`read`, both through resolver | T2, T4 | `lingo-store.test.ts` round-trip in temp userData |
| AC-064 | Store never reads/writes API key; key stays in `config.json` | T2, T4 | code review (no `key-store`/`config.json` import) + test |
| AC-065 | No new IPC channel / preload method; allowlist unchanged | T4 (review) | diff review of `preload/index.ts` + `shared/ipc.ts` (no change) |

Every AC-059…AC-065 maps to ≥1 task.

## Handoff summary for Dev

- **Do:** T1→T2→T3 in order, then T4. Reuse `safeJoin` (`paths.ts:14-21`); do **not** re-implement lexical confinement.
- **D1-A is the load-bearing bit:** the `realpath` guard resolves symlinks on the longest *existing* ancestor and re-confirms containment in `realpathSync(lingoRootPath())`. Root exists because `ensureLingoRoot()` runs first at startup.
- **Do not:** add any IPC channel, preload method, `shared` type, renderer code, `list`/`delete`/`rename`, atomic-write, or read the API key. Those are explicitly out of scope (FR-LS5, AC-065).
- **Security:** invariant 5 (confinement, incl. symlink) and invariant 4 (no secret in `.lingo`, no path/content logging) must hold — re-check via `pnpm dev` + tests before claiming done.
