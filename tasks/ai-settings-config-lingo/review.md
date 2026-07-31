# Code Review — ai-settings-config-lingo

Reviewer: CR · Date: 2026-07-31 · Branch: `feature/ai-settings-config-lingo` (7 commits off `master`)
Requirements: `requirements.md` (AC-001..AC-010) · Plan: `plan.md` · Dev: `break-task.md` · QA: `test-checklist.md`

## Verdict: **APPROVED**

All four hard-gate conditions met:
1. Artifacts present — req / plan / break-task / test-checklist / review (this file). ✅
2. Zero block, zero major findings. ✅
3. Verification green this turn (see below). ✅
4. AC-ID coverage 100% (AC-001..AC-010). ✅

## Verification (re-run this turn)

| Command | Result |
|---------|--------|
| `pnpm typecheck` | PASS — 0 errors (tsc node + vue-tsc web) |
| `pnpm lint` | PASS — 0 errors |
| `pnpm test` | PASS — 32 files, 241 tests |
| `pnpm build` | PASS — electron-vite production build |

## Scope check (every changed file maps to a plan task)

All 19 source files map to plan §4 (T1–T6). No scope creep. Artifact docs (req/plan/break) are expected task outputs. Claude residue in `src/` is only: intentional `isProvider('claude')===false` test assertion, an `assertAllowlisted('http://api.anthropic.com/v1')` negative test, and doc-path/acceptance comments — no live Claude code (`claude.ts` adapter deleted).

## Security invariants (8/8 hold)

| # | Invariant | Result |
|---|-----------|--------|
| 1 | Context isolation / sandbox / no nodeIntegration | PASS — unchanged; window options untouched |
| 2 | Preload allowlist | PASS — `preload/index.ts` adds one named `deleteModel` method; no raw `ipcRenderer`/generic invoke |
| 3 | Validate every IPC arg | PASS — `settings:delete-model` handler validates `isProvider(provider)` + non-empty-string `modelId` before any config read; membership re-checked in service (`services/settings.ts:70`) |
| 4 | Secret stays in main | PASS — `deletedModels` internal to `ConfigShape`; `getMetadata` unchanged (no key on `SettingsData`); config.json main-only + gitignored (`.gitignore:7`, `.lingo/config.json`) |
| 5 | Path confinement | PASS — `configFilePath()` = `join(lingoRootPath(),'config.json')`, a main-owned constant; delete takes `provider`+`modelId` only, no path from renderer |
| 6 | Navigation + CSP | PASS (unchanged); CSP `connect-src` derives from `ALLOWED_ORIGINS` → auto-shrinks when claude origin removed (no drift) |
| 7 | No SSRF | PASS — removing claude only shrinks `PROVIDER_ORIGINS`/`ALLOWED_ORIGINS`; delete flow makes no network call |
| 8 | No eval / v-html | PASS — delete confirm renders plain text; no `v-html`/`innerHTML` |

## Correctness spot-checks

- Tombstone filter in `setModels` (`key-store.ts:216-218`) removes tombstoned ids before merge → sync never re-adds (AC-008). ✅
- `removeModel` (`key-store.ts:249-255`): drops from `models[]`, dedups tombstone push, clears `defaultModel` when it was the deleted id (AC-007). ✅
- `parseDeletedModels` legacy-safe (absent field → `[]` per provider). ✅
- IPC/service/preload/store chain mirrors `setModelEnabled` exactly; error envelope `{ok:false,error:{code,message}}` via existing `invalidProvider`/`invalidInput`/`persist` — no new `ErrorCode`, no stack/path leak (AC-009). ✅
- Config path moved to `.lingo`, `writeConfig` keeps `mode: 0o600` (unchanged). ✅
- Claude removed cleanly: `Provider` union, `PROVIDERS`, `PROVIDER_OPTIONS`, `DEFAULT_MODELS`, `providerRegistry`, origins, `syncing`/`draftKeys`/empty maps — typecheck-enforced completeness (AC-002/AC-003). ✅

## Rules compliance

- Layering: renderer → `window.api.*` (no fetch/ipcRenderer/Node); business logic in store action, component only calls `settings.deleteModel`; service free of Electron/IPC types; fs in key-store. ✅
- No `any`; shared types in `src/shared/`. ✅
- No hardcoded hex — toggles/delete use `text-muted`/`text-danger`/`border-danger`/`border-border`/`bg-surface` tokens. ✅
- Collapse state local + in-memory, default collapsed (NFR-5, AC-004/005). ✅
- Comments are WHY-only and short. ✅
- Git hygiene: Conventional Commits, one purpose each, no `Co-Authored-By`, no `--no-verify`. ✅

## Findings

None (block/major/minor/nit). Clean.

## AC coverage

| AC | Supported by | Status |
|----|--------------|--------|
| AC-001 | `paths.ts:10`, `key-store.ts` `0o600` | Covered (on-disk = MANUAL) |
| AC-002 | `providers.ts` PROVIDER_OPTIONS, `SettingsView` v-for | Covered (visual = MANUAL) |
| AC-003 | `Provider` union, registry, `providers.test.ts:22` | Covered |
| AC-004 | `providerExpanded` reactive, `v-show`, `toggleProvider` | Covered (visual = MANUAL) |
| AC-005 | `modelsExpanded`, `toggleModels`, `v-show` | Covered (visual = MANUAL) |
| AC-006 | preload→handler→service→`removeModel`→store→UI 2-step | Covered (e2e click = MANUAL) |
| AC-007 | `removeModel` clears default; `key-store.test.ts` | Covered |
| AC-008 | `setModels` tombstone filter; tests | Covered |
| AC-009 | handler/service error envelope; `settings.test.ts` | Covered (friendly UI = MANUAL) |
| AC-010 | theme tokens, no hex | Covered (light/dark = MANUAL) |

## Pre-merge dependency (non-blocking)

QA marked interactive/on-disk AC as **MANUAL** (Electron can't run headless here). Recommend the user run the `pnpm dev` smoke in `test-checklist.md` §MANUAL before merge — especially AC-001 (config file created at `<userData>/.lingo/config.json`, mode `0o600`, no key in renderer) and AC-006/AC-010 (delete flow + light/dark). These have strong static + unit evidence; not a CR blocker.

Next step: user can run `/pr` to draft the PR.
