# Plan — ai-settings-config-lingo

**Status:** Approved (design decisions 1A + 2A confirmed by user).
**Requirements:** `tasks/ai-settings-config-lingo/requirements.md` (AC-001..AC-010).

## Goal

Consolidate the API-key config under `.lingo`, remove Claude from the provider
surface, and make the AI Settings screen collapsible with a per-model **delete**
(tombstone-backed so `syncModels` never re-adds a deleted model). No auto-migration,
no new persistence layer, no new `ErrorCode`.

---

## 1. Design decisions (frozen)

### Decision 1 = A — tombstone as a sibling map
Record deleted models in a new `deletedModels: Record<Provider, string[]>` field on
`ConfigShape` (`src/main/config/key-store.ts:23`). Sibling-map shape mirrors the
existing `models` / `defaultModel` maps, so legacy files stay readable: a
`parseDeletedModels(raw)` falls back to `[]` per provider when the field is absent
(same pattern as `parseModels` at `key-store.ts:81`). `setModels` (`key-store.ts:191`)
filters the fetched list against the tombstone in one line before merge.
*Why:* additive + legacy-safe (matches the Q1=B rationale already in the file at
`key-store.ts:21`), no separate file, no migration.

### Decision 2 = A — inline 2-step delete confirm in the model row
Delete is a `Trash2` button in each model `<li>` (`SettingsView.vue:306`). Clicking it
swaps that row into a confirm state ("Xóa model? [Xóa] [Hủy]") using a local
`confirmingDelete` ref keyed by `${provider}:${modelId}`. Theme via Tailwind tokens
(`text-danger`, `border-border`, `bg-surface` — as already used at
`SettingsView.vue:251-257`); copy centralized in `src/renderer/src/lib/copy.ts`.
*Why:* no modal component to build, consistent with the existing inline key-delete
button, satisfies FR-6's "confirmation step" and AC-010 theming.

### TL-decided points (unchanged, restated)
- **Config path:** `configFilePath()` (`src/main/config/paths.ts:6`) becomes
  `join(lingoRootPath(), 'config.json')`. Still written via `writeConfig` with
  `mode: 0o600` (`key-store.ts:149`). **No** migration, **no** `resolveLingoPath`/
  `lingo-store` indirection — the path is a main-owned constant, not renderer-derived,
  so invariant 5 is satisfied without runtime path resolution. `ensureLingoRoot()`
  already runs at `app.whenReady()` before `registerIpc()` (`src/main/index.ts:68`),
  so the `.lingo` dir exists before the first config read/write.
- **IPC contract** mirrors `setModelEnabled` exactly (see §2).
- **`key-store.removeModel(provider, modelId)`:** remove from `models[]`, add to
  `deletedModels[provider]` (dedup), clear `defaultModel[provider]` if it was that id.
- **Expand/collapse state:** local to `SettingsView` (two `reactive` maps keyed by
  provider, default collapsed `false`). Not in the store, never persisted (NFR-5).

---

## 2. IPC contract change (new channel)

Follows `skills/ipc-contract-design` — one channel + typed req/resp + one named
preload method + one validated main handler. Mirrors the existing `setModelEnabled`
chain end-to-end.

| Layer | Addition |
|-------|----------|
| **shared** `ipc.ts:7` `IPC` | `settingsDeleteModel: 'settings:delete-model'` |
| **shared** `ipc.ts:308` `Api` | `deleteModel(provider: Provider, modelId: string): Promise<Result<SettingsData>>` |
| **preload** `index.ts:8` | `deleteModel: (provider, modelId) => ipcRenderer.invoke(IPC.settingsDeleteModel, provider, modelId)` |
| **main ipc** `settings.ts` | `ipcMain.handle(IPC.settingsDeleteModel, …)` |
| **main service** `settings.ts` | `deleteModel(provider, modelId): Result<SettingsData>` |
| **renderer store** `settings.store.ts` | `deleteModel = (p, id) => run(() => api.deleteModel(p, id))` |

**Request:** `(provider: unknown, modelId: unknown)` — both untrusted.
**Response:** `Result<SettingsData>` (same envelope as every settings mutation).

**Handler validation (invariant 3), reusing existing error helpers in `settings.ts:21-27`:**
```
if (!isProvider(provider))                         return invalidProvider()   // INVALID_PROVIDER
if (typeof modelId !== 'string' || modelId.length === 0)
                                                    return invalidInput('modelId must be a non-empty string') // INVALID_INPUT
return deleteModel(provider, modelId)
```

**Service (`services/settings.ts`), mirroring `setModelEnabled` at `settings.ts:62`:**
```
export function deleteModel(provider, modelId): Result<SettingsData> {
  if (!keyStore.getModels(provider).some((m) => m.id === modelId))
    return invalidInput('Unknown model for this provider')   // membership needs config → validated here
  return persist(() => keyStore.removeModel(provider, modelId))
}
```

**Error codes:** reuse `INVALID_PROVIDER`, `INVALID_INPUT`, `CONFIG_WRITE_FAILED`
(via `persist`). **No new `ErrorCode`.**

---

## 3. ConfigShape delta (`src/main/config/key-store.ts`)

```ts
interface ConfigShape {
  …existing…
  deletedModels: Record<Provider, string[]>   // NEW tombstone (Decision 1A)
}
```

- **`emptyDeletedModels()`** — new helper `{ gemini: [], openai: [] }` (claude removed, see T1).
- **`defaultConfig()`** (`key-store.ts:53`) — add `deletedModels: emptyDeletedModels()`.
- **`parseDeletedModels(raw)`** — new; per provider, keep only non-empty strings, else `[]`
  (copy the shape of `parseProviders` at `key-store.ts:68`).
- **`readConfig()`** (`key-store.ts:124`) — add `deletedModels: parseDeletedModels(obj['deletedModels'])`.
- **`writeConfig`** (`key-store.ts:148`) — no change (serializes the whole shape).
- **`setModels`** (`key-store.ts:191`) — filter the tombstone before merge (AC-008):
  ```
  const tombstoned = new Set(config.deletedModels[provider])
  const fetchedKept = fetched.filter((m) => !tombstoned.has(m.id))
  ```
  then merge `fetchedKept` instead of `fetched`.
- **`removeModel(provider, modelId)`** — NEW:
  ```
  const config = readConfig()
  config.models[provider] = config.models[provider].filter((m) => m.id !== modelId)
  if (!config.deletedModels[provider].includes(modelId))
    config.deletedModels[provider].push(modelId)          // dedup
  if (config.defaultModel[provider] === modelId)
    config.defaultModel[provider] = null                  // AC-007
  writeConfig(config)
  ```
- **`getMetadata()`** (`key-store.ts:305`) — **no change**; `deletedModels` is internal
  and never crosses IPC (it is not on `SettingsData`).

---

## 4. Affected files

Legend: **[new]** create · **[mod]** modify · **[del]** delete

### shared
- `src/shared/providers.ts` **[mod]** — drop `'claude'` from `Provider` (l.5), `PROVIDERS` (l.7), `PROVIDER_OPTIONS` (l.14), `DEFAULT_MODELS` (l.54). FR-2.
- `src/shared/ipc.ts` **[mod]** — add `settingsDeleteModel` channel + `Api.deleteModel`. FR-7.

### main
- `src/main/config/paths.ts` **[mod]** — `configFilePath()` → `join(lingoRootPath(), 'config.json')`. FR-1.
- `src/main/config/key-store.ts` **[mod]** — remove `claude` from `emptyProviders`/`emptyModels`/`emptyDefaultModel` (l.41-51); add `deletedModels` field + `emptyDeletedModels` + `parseDeletedModels` + `removeModel`; tombstone filter in `setModels`. FR-8, FR-3.
- `src/main/adapters/providers/index.ts` **[mod]** — remove `claude` from `providerRegistry` (l.7) and the `claudeProvider` import (l.4). FR-3.
- `src/main/adapters/providers/origins.ts` **[mod]** — remove the `claude` origin (l.9). Cascades to `ALLOWED_ORIGINS` and the CSP builder that imports it (single source of truth, l.5-6). FR-3.
- `src/main/adapters/providers/claude.ts` **[del]** — delete the adapter. FR-3.
- `src/main/ipc/settings.ts` **[mod]** — add the `settingsDeleteModel` handler; import `deleteModel`. FR-7.
- `src/main/services/settings.ts` **[mod]** — add `deleteModel` service fn. FR-7.

### preload
- `src/preload/index.ts` **[mod]** — add `deleteModel` to the `api` object (l.8). FR-7.

### renderer
- `src/renderer/src/stores/settings.store.ts` **[mod]** — remove `claude` from `syncing` reactive (l.23); add `deleteModel` action + export it. FR-3, FR-7.
- `src/renderer/src/views/SettingsView.vue` **[mod]** — remove `claude` from `draftKeys` (l.12); add provider-settings + models-list collapse toggles; add inline 2-step delete in the model row. FR-4/5/6.
- `src/renderer/src/lib/copy.ts` **[mod]** — add delete + collapse copy strings under `COPY.settings`. FR-6.

### tests (updated/added by Dev; QA verifies against AC)
- `src/shared/providers.test.ts` **[mod]** — drop claude expectations; assert `isProvider('claude') === false` (AC-003).
- `src/main/config/paths.test.ts` **[mod]** — assert `configFilePath()` is under `.lingo` (AC-001).
- `src/main/config/key-store.test.ts` **[mod/add]** — remove claude cases; add `removeModel` (tombstone dedup, clears default) + `setModels` skips tombstoned (AC-006/007/008). *(mocks `configFilePath` at l.9, so the path change doesn't affect it.)*
- `src/main/ipc/settings.test.ts` **[mod/add]** — remove claude cases; add `settingsDeleteModel` validation (bad provider/empty modelId → error envelope, AC-009).
- `src/main/adapters/providers/origins.test.ts` **[mod]** — drop claude origin expectation.
- `src/main/adapters/providers/list-models.test.ts` **[mod]** — remove claude coverage.

---

## 5. Task breakdown (each ≈ 1 commit)

### T1 — Remove Claude across shared/main/preload/renderer
**Scope:** delete claude from the `Provider` union and every derived literal; delete
the adapter. Removing a union member forces every `Record<Provider,…>` literal to
update, so this is one atomic "remove claude" change.
**Files:** `shared/providers.ts`, `main/adapters/providers/index.ts`,
`origins.ts`, `claude.ts` **[del]**, `key-store.ts` (empty maps only),
`settings.store.ts` (`syncing`), `SettingsView.vue` (`draftKeys`);
tests `providers.test.ts`, `origins.test.ts`, `list-models.test.ts`,
`key-store.test.ts`, `settings.test.ts`.
**AC:** AC-002, AC-003.
**Verify:** `pnpm typecheck && pnpm lint && pnpm test`; grep `claude` in `src/` returns
nothing outside git history; `pnpm dev` → Settings shows only Gemini + OpenAI.

### T2 — Move config file under `.lingo`
**Scope:** `configFilePath()` → `join(lingoRootPath(), 'config.json')`.
**Files:** `main/config/paths.ts`; `paths.test.ts`.
**AC:** AC-001.
**Verify:** `pnpm typecheck && pnpm test`; `pnpm dev` → add a key, confirm
`<userData>/.lingo/config.json` is created with mode `0o600`, no key in the renderer.

### T3 — Tombstone in ConfigShape + `removeModel` + `setModels` filter
**Scope:** add `deletedModels` field, `emptyDeletedModels`, `parseDeletedModels`,
`removeModel`; filter tombstone in `setModels`.
**Files:** `main/config/key-store.ts`; `key-store.test.ts`.
**AC:** AC-007 (clears default), AC-008 (sync skips tombstoned); supports AC-006.
**Verify:** `pnpm test` — new unit tests red→green for dedup, default-clear, and
`setModels` skipping a tombstoned id; legacy config (no `deletedModels`) parses to `[]`.

### T4 — `settings:delete-model` IPC contract
**Scope:** channel + `Api.deleteModel` + preload method + service `deleteModel` +
handler validation + store action. (Depends on T3's `removeModel`.)
**Files:** `shared/ipc.ts`, `preload/index.ts`, `main/ipc/settings.ts`,
`main/services/settings.ts`, `renderer/stores/settings.store.ts`;
`settings.test.ts` (ipc).
**AC:** AC-006 (IPC path), AC-007, AC-008 (main removes + returns fresh `SettingsData`),
AC-009 (invalid → error envelope).
**Verify:** `pnpm typecheck && pnpm lint && pnpm test`; manual `pnpm dev` — invalid
provider/empty modelId returns `{ ok:false, error:{ code } }`, no crash.

### T5 — Collapsible provider + models sections
**Scope:** two local `reactive` collapse maps (default collapsed); toggle buttons on
the provider settings block and the models list; wrap the existing markup in `v-show`.
Add copy strings.
**Files:** `renderer/views/SettingsView.vue`, `renderer/lib/copy.ts`.
**AC:** AC-004, AC-005, AC-010 (toggles themed).
**Verify:** `pnpm typecheck && pnpm lint`; `pnpm dev` — default collapsed on open,
toggles show/hide, state resets on restart; light + dark both correct.

### T6 — Inline 2-step delete in the model row
**Scope:** `confirmingDelete` local ref keyed by `${provider}:${modelId}`; `Trash2`
button → confirm row ("Xóa model? [Xóa] [Hủy]") → calls `settings.deleteModel`. Add copy.
**Files:** `renderer/views/SettingsView.vue`, `renderer/lib/copy.ts`.
**AC:** AC-006 (UI), AC-010 (delete button + confirm themed).
**Verify:** `pnpm typecheck && pnpm lint`; `pnpm dev` — delete a model, it disappears;
deleting the default clears it; re-sync does not re-add it; error `code` surfaces via
`ERROR_TEXT`; light + dark both correct.

---

## 6. AC coverage

| AC | Requirement | Task(s) |
|----|-------------|---------|
| AC-001 | Config at `<userData>/.lingo/config.json`, mode `0o600`, no key over IPC | T2 |
| AC-002 | Only Gemini + OpenAI in provider list | T1 |
| AC-003 | `'claude'` not a `Provider`; registry has no claude; `isProvider('claude')===false` | T1 |
| AC-004 | Provider settings block collapse/expand, default collapsed, in-memory | T5 |
| AC-005 | Models list collapse/expand | T5 |
| AC-006 | Delete + confirm → `window.api.deleteModel()` → main validates + removes → gone | T4, T6 |
| AC-007 | Deleting the `defaultModel` clears it | T3, T4 |
| AC-008 | Sync does NOT re-add a deleted (tombstoned) model | T3, T4 |
| AC-009 | Invalid delete → `{ ok:false, error:{ code, message } }`, friendly UI, no crash | T4 |
| AC-010 | Toggles + delete button use theme tokens, correct in light/dark | T5, T6 |

Every AC-ID maps to ≥ 1 task. ✅

---

## 7. Security note (invariants held)

- **Invariant 3 (validate every IPC arg):** the new `settings:delete-model` handler
  checks `isProvider(provider)` and `modelId` is a non-empty string before any config
  read; model *membership* is re-checked in the service (needs config). Mirrors the
  proven `setModelEnabled` chain.
- **Invariant 4 (secret stays in main):** `removeModel` and `deleteModel` touch only
  `models`/`defaultModel`/`deletedModels` metadata; `getMetadata` still returns no key
  material; `deletedModels` is internal and never added to `SettingsData`. The config
  file (which holds the key) stays main-only and gitignored.
- **Invariant 5 (path confinement):** `configFilePath()` is a main-owned constant
  (`join(lingoRootPath(), 'config.json')`), never renderer-derived — no traversal
  surface. `.lingo` root is guaranteed by `ensureLingoRoot()` at startup.
- **Errors:** failures return the `{ ok:false, error:{ code, message } }` envelope via
  the existing `persist`/`invalidInput`/`invalidProvider` helpers — no stack, no path,
  no secret crosses IPC.
- **SSRF (invariant 7) unaffected:** removing the claude origin only *shrinks* the
  allowlist; `origins.ts` remains the single source feeding `ALLOWED_ORIGINS` + CSP.

Re-run the manual invariant check (`security.md`) after T2 and T4 via `pnpm dev`
(config path + new IPC channel are the high-risk touches).

---

## 8. Handoff note for Dev

- Do T1 → T2 first (independent cleanups). Then **T3 before T4** — the `deleteModel`
  service depends on `key-store.removeModel`. T5/T6 are renderer-only and can follow.
- **Copy `setModelEnabled` verbatim** as the template for the whole delete chain
  (channel → `Api` → preload → handler → service → store action) — same validation
  shape, same `Result<SettingsData>` envelope, **no new `ErrorCode`**.
- `key-store.test.ts` mocks `configFilePath` (l.9), so T2's path change won't break it;
  add a dedicated `configFilePath` assertion in `paths.test.ts` instead.
- Tombstone lives **only** in `ConfigShape` — do **not** add it to `SettingsData`/
  `ProviderMetadata` (it's internal; the renderer never needs it).
- Expand/collapse is **local component state**, default collapsed, no store, no persist
  (NFR-5). Reset-on-restart is the expected behavior, not a bug.
- Theming: reuse the tokens already in the file (`text-danger`, `border-border`,
  `bg-surface`, `text-muted`) — **no hex** (AC-010). New user-facing strings go in
  `COPY.settings` in `copy.ts`, in Vietnamese.
- Run the matching verification per `verification-loop.md` each task; T2 and T4 also
  need a `pnpm dev` invariant smoke (config path / new IPC channel).
