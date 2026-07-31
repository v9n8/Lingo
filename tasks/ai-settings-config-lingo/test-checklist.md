# Test Checklist — ai-settings-config-lingo

Branch: `feature/ai-settings-config-lingo` · Requirements: `requirements.md` (AC-001..AC-010) · Plan: `plan.md` · Dev: `break-task.md`
QA date: 2026-07-31 · Verifier: QA

## Verification loop (this turn)

| Command | Result |
|---------|--------|
| `pnpm typecheck` | PASS — 0 errors (tsc node + vue-tsc web) |
| `pnpm lint` | PASS — 0 errors (eslint .ts/.vue) |
| `pnpm test` | PASS — 32 files, 241 tests passed |
| `pnpm build` | Not re-run this turn (Dev reported success in break-task.md; typecheck+lint+test green — bundle-affecting change is low risk). Re-run before PR if desired. |

GUI note: `pnpm dev` (Electron) requires an interactive display and cannot be exercised headless in this environment (`timeout` unavailable on macOS; Electron needs a window). Interactive/visual/on-disk AC are marked **MANUAL** with exact repro steps below. Every such AC still has strong static + unit-test evidence.

## Per-AC verdicts

| AC | Verdict | Evidence |
|----|---------|----------|
| AC-001 | **PASS** | `paths.ts:10-12` `configFilePath()` = `join(lingoRootPath(),'config.json')` → `<userData>/.lingo/config.json`; `key-store.ts:172` `writeConfig` uses `{ mode: 0o600 }`; `getMetadata` (`key-store.ts:344`) returns counts/labels + model metadata only — no key value crosses IPC (invariant 4). Unit test `paths.test.ts:26-28` asserts path under `.lingo`. Runtime on-disk mode = MANUAL smoke (optional). |
| AC-002 | **PASS** | `providers.ts:14-17` `PROVIDER_OPTIONS` = gemini + openai only; `SettingsView.vue:263` renders `v-for="p in PROVIDER_OPTIONS"`. No claude literal. Visual confirmation = MANUAL. |
| AC-003 | **PASS** | `providers.ts:5` `Provider = 'gemini' \| 'openai'`; `adapters/providers/index.ts:6-9` `providerRegistry` has no claude; `claude.ts` adapter deleted; `origins.ts:7-10` no claude origin. Test `providers.test.ts:22` `isProvider('claude') === false`. Typecheck green. |
| AC-004 | **PASS (code) / MANUAL (visual)** | `SettingsView.vue:16` `providerExpanded` reactive default `false` (collapsed); `toggleProvider` (l.19); block wrapped `v-show="providerExpanded[p.id]"` (l.290); local state, never persisted (NFR-5). Interactive default-collapsed + reset-on-restart = MANUAL. |
| AC-005 | **PASS (code) / MANUAL (visual)** | `SettingsView.vue:17` `modelsExpanded` default `false`; `toggleModels` (l.23); models block `v-show="modelsExpanded[p.id]"` (l.360). Interactive = MANUAL. |
| AC-006 | **PASS** | Full chain present + tested: preload `deleteModel` (`preload/index.ts:17`, one named method — no raw ipcRenderer), handler `settings.ts:73-77`, service `settings.ts:70-77`, key-store `removeModel` (`key-store.ts:249-255`), store action (`settings.store.ts:85`), UI 2-step confirm (`SettingsView.vue:396-420`). Tests: `key-store.test.ts:159` (removeModel drops model), `settings.test.ts:123-129` (ipc validates + delegates). End-to-end UI click = MANUAL. |
| AC-007 | **PASS** | `removeModel` clears `defaultModel[provider]` when it was the deleted id (`key-store.ts:253`). Test `key-store.test.ts:165-168`. |
| AC-008 | **PASS** | `setModels` filters against tombstone before merge (`key-store.ts:217-218`); `parseDeletedModels` legacy-safe (absent → `[]`). Tests `key-store.test.ts:172` (not re-added), `:179` (dedup), `:187` (legacy config). |
| AC-009 | **PASS** | Handler returns `invalidProvider()` / `invalidInput()` envelope on bad args (`settings.ts:73-76`); service returns `CONFIG_WRITE_FAILED` via `persist` on fs error; no stack/path leaks. Renderer maps `error.code` → friendly `ERROR_TEXT` (`copy.ts:168,171,172`; view `SettingsView.vue:50,446`). Test `settings.test.ts:123-127` (bad provider / empty / non-string modelId all rejected, service not called). Friendly-UI render = MANUAL. |
| AC-010 | **PASS (no hex) / MANUAL (visual)** | `grep '#[0-9a-fA-F]{3,6}' SettingsView.vue` → none. Toggles/delete use tokens `text-muted`, `text-danger`, `border-danger`, `border-border`, `bg-surface`. Light/dark visual render = MANUAL. |

## Security spot-check (8 invariants — high-risk touches: IPC + config path)

| # | Invariant | Result |
|---|-----------|--------|
| 1 | Context isolation / sandbox / no nodeIntegration | PASS — `window.ts:13-15` `contextIsolation:true, sandbox:true, nodeIntegration:false`; both windows use `hardenedWebPreferences`. |
| 2 | Preload fixed allowlist | PASS — `preload/index.ts` exposes one named `deleteModel` method; no raw `ipcRenderer` / generic `invoke(channel,...)`. |
| 3 | Validate every IPC arg | PASS — new handler validates `isProvider(provider)` + non-empty-string `modelId` before any config read; membership re-checked in service (`settings.ts:73`). Test proves bad provider / empty / numeric modelId rejected without calling the service. |
| 4 | Secret stays in main | PASS — `deletedModels` internal to `ConfigShape`, never on `SettingsData`; `getMetadata` returns no key; `grep -riE 'api[_-]?key' src/renderer` → only a UI copy string (`MISSING_API_KEY` label), no secret value. |
| 5 | Path confinement | PASS — `configFilePath()` is a main-owned constant under `.lingo`, never renderer-derived; delete takes only `provider`+`modelId`, no path. |
| 6 | Navigation + CSP | PASS (unchanged) — `window.ts:25` `setWindowOpenHandler`, l.29 `will-navigate` guard; `index.ts:74` CSP header, `connect-src 'self'`. |
| 7 | No SSRF | PASS — removing claude only shrinks `PROVIDER_ORIGINS`/`ALLOWED_ORIGINS` (`origins.ts`); delete flow makes no network call. |
| 8 | No eval / v-html | PASS — no `eval`/`v-html` in changed files; delete confirm renders plain text. |

## Layering / repo-convention checks

- Renderer talks to main only via `window.api.*` (`@/lib/api` → preload); no `fetch`/`ipcRenderer`/Node in renderer. PASS.
- Main service `settings.ts` holds no Electron/IPC types; validation in `ipc/`, fs in `key-store`. PASS.
- No hardcoded hex in changed UI. PASS.
- No `Co-Authored-By` on branch (`git log master..HEAD --grep=Co-Authored-By` → empty). PASS.
- `claude` residue in `src/`: only intentional test assertion + doc-path comments (`.claude/rules/…`) + one MANUAL-acceptance comment in `openai.ts:26`. No live claude code. PASS.

## MANUAL steps for the user (`pnpm dev`)

1. **AC-001** — add a key for a provider, then confirm `<userData>/.lingo/config.json` exists with mode `0o600` (`ls -l@`), and DevTools → no key value anywhere in the renderer.
2. **AC-002** — open Settings: only "Google Gemini" and "OpenAI" provider sections appear.
3. **AC-004 / AC-005** — on open both provider-settings and models sections are collapsed; clicking each chevron toggles show/hide; restart the app → back to collapsed.
4. **AC-006** — with a synced provider, click a model's trash icon → confirm row appears → click "Xóa" → model disappears from the list.
5. **AC-007** — delete the model currently set as default → the default-model select clears to "no default".
6. **AC-008** — after deleting a model, click "Sync" → the deleted model does NOT reappear.
7. **AC-009** — (fault-injection, optional) trigger a failed delete → a friendly Vietnamese error shows, app does not crash.
8. **AC-010** — toggle light/dark theme → toggles, chevrons, and delete/confirm/cancel buttons render correctly in both.

## Gate status

- All AC-001..AC-010 have a verdict. ✅
- Verification green for every side touched (typecheck / lint / test). ✅
- **No FAIL.** ✅
- No security invariant broken. ✅

**Ready for CR** (with the MANUAL `pnpm dev` visual/on-disk smoke above recommended before merge; no blocker found in static + automated verification).
