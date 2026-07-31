# Break-task — ai-settings-config-lingo

Branch: `feature/ai-settings-config-lingo` (off `master`).
Plan: `tasks/ai-settings-config-lingo/plan.md` · Requirements: `requirements.md` (AC-001..AC-010).

Order: T1 → T2 → **T3 before T4** → T5 → T6.

| Task | Scope | AC | Status | Commit |
|------|-------|----|--------|--------|
| T1 | Remove Claude across shared/main/preload/renderer + delete adapter | AC-002, AC-003 | done | `20d78f9` |
| T2 | Move config file under `.lingo` | AC-001 | done | `5204b7d` |
| T3 | Tombstone in ConfigShape + `removeModel` + `setModels` filter | AC-007, AC-008 (supports AC-006) | done | `e3043b4` |
| T4 | `settings:delete-model` IPC contract | AC-006, AC-007, AC-008, AC-009 | done | `b1b382e` |
| T5 | Collapsible provider + models sections | AC-004, AC-005, AC-010 | done | `7d94fa9` |
| T6 | Inline 2-step delete in the model row | AC-006, AC-010 | done | `52f1622` |

## Verification (final, this branch)

- `pnpm typecheck` → 0 errors (tsc node + vue-tsc web).
- `pnpm lint` → 0 errors.
- `pnpm test` → 32 files, 241 passed (was 234 on `master`; +7 new/updated: providers AC-003, paths AC-001, key-store tombstone x5, ipc delete-model, minus the removed Claude list-models case).
- `pnpm build` → succeeds.

## Notes per task

- **T1** — `grep claude src/` now returns only the intentional `isProvider('claude')===false` assertion (`providers.test.ts:22`) and the `.claude/rules` path in a comment. `claude.ts` adapter deleted. Removing the union member forced every `Record<Provider,…>` literal to update in one atomic commit.
- **T2** (security-sensitive: config path) — `configFilePath()` = `join(lingoRootPath(), 'config.json')` (`paths.ts:9`). Invariant 3/4/5 re-checked statically: path is a main-owned constant, never renderer-derived (no traversal surface, inv 5); key stays main-only, no new IPC (inv 3/4); `writeConfig` keeps mode `0o600` (`key-store.ts`). No migration. **Manual `pnpm dev` smoke still pending** (add a key → confirm `<userData>/.lingo/config.json` created 0o600, no key in renderer) — flagged for QA.
- **T3** — tombstone `deletedModels` lives ONLY in `ConfigShape`; `getMetadata()` unchanged so it never reaches `SettingsData`/renderer. `parseDeletedModels` legacy-safe (absent → `[]`). `setModels` filters tombstone before merge.
- **T4** (security-sensitive: new IPC channel) — handler mirrors `setModelEnabled`: `isProvider` + non-empty-string `modelId` validated before any config read (inv 3), membership re-checked in service. Preload exposes one named `deleteModel` method, no raw ipcRenderer (inv 2). No key crosses IPC (inv 4). No new `ErrorCode`. Also added `deleteModel` to the renderer `@/lib/api` wrapper (typecheck-forced). **Manual `pnpm dev` smoke pending** (invalid provider/empty modelId → `{ ok:false, error:{ code } }`, no crash) — flagged for QA.
- **T5** — collapse state is two local `reactive` maps default `false` (collapsed), never persisted (NFR-5); reset-on-restart is expected. Chevron toggles use `text-muted`/`border-border` tokens.
- **T6** — inline confirm keyed `${provider}:${modelId}`; delete/cancel + trash use `text-danger`/`border-danger`/`border-border` tokens (all defined for light + dark in `main.css`). Errors surface via existing `ERROR_TEXT`.

## Pending manual verification (QA / `pnpm dev`)

UI + fs-runtime AC that unit tests can't fully cover:
- AC-001 — config file actually created at `<userData>/.lingo/config.json`, mode `0o600`.
- AC-002 — Settings shows only Gemini + OpenAI.
- AC-004 / AC-005 — toggles collapse/expand, default collapsed on open, reset on restart.
- AC-006 — delete + confirm removes the model from the list end-to-end.
- AC-009 — friendly error surfaces on a failed delete, no crash.
- AC-010 — toggles + delete button render correctly in light AND dark.
