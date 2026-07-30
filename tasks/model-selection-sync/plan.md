# Plan — Model selection & sync + UI tiếng Việt (Epic J + Epic L)

> STATUS: **FINALIZED — approved 2026-07-29 (Q1=B, Q2=A, Q3=A, Q4=A; re-sync→fallback accepted).** Delta on `feature/multi-provider-translate`,
> extending the finalized MVP plan (`tasks/product-requirements/plan.md`). Requirements are
> FROZEN: `tasks/model-selection-sync/requirements.md`, AC-031…AC-045 immutable, DJ1–DJ8 locked.
>
> HARD-GATE: do NOT hand off to `/dev` until (1) this plan is approved, (2) it exists on disk,
> (3) every AC-031…AC-045 maps to ≥1 task (see §9). Decisions DJ1–DJ8 are NOT re-opened here.

Anchors are cited `file:line` against the REAL current code (read this turn), not the prior plan.

---

## 1. Goal

Make the translation **model** user-configurable per provider, and move UI copy to Vietnamese:

1. **Sync** each provider's available models from its list-models endpoint (main-side, key stays in
   main), filter to text-generation-capable models per DJ3, and persist per-provider metadata.
2. Let the user **enable/disable** models and pick a **default model per provider**, plus a global
   **default context / default tone**; TranslateView initializes from these.
3. TranslateView gains **provider + model** selectors; each translate request carries
   `provider` + `model` (DJ7, breaking `TranslateRequest`).
4. Main **validates** the requested `model` against the synced+enabled set (or the hardcoded
   fallback when unsynced) before it is ever built into the Gemini URL path or a prompt (AC-038).
5. Config schema evolves **back-compat** (NFR-14/AC-043); unsynced providers fall back to the
   current hardcoded model (DJ6).
6. **Epic L**: all Settings/Translate copy comes from one centralized Vietnamese copy module (DJ1).

Everything privileged (network, secret, fs) stays in **main** behind validated IPC; the renderer
stays untrusted; all 8 security invariants hold; no new outbound host, no DB, no backend.

---

## 2. Existing code touched (confirmed, file:line)

| Concern | Location | Change |
|---|---|---|
| IPC channels / error codes / `TranslateRequest` / `SettingsData` / `Api` | `src/shared/ipc.ts:7-13,16-23,35-41,59-72,79-85` | **extended** (§3) |
| Provider/context/tone constants + guards | `src/shared/providers.ts:5-62` | add `DEFAULT_MODELS` + `isModelInfo`/shape (§3.2) |
| Provider interface + `TranslateCall` + `classifyHttpStatus` | `src/main/adapters/providers/types.ts:3-45` | add `listModels` + `ModelInfo`; `model` on `TranslateCall` (§4) |
| Gemini adapter (hardcoded `MODEL`, model in URL path) | `src/main/adapters/providers/gemini.ts:10-11,32-54` | model from call; add `listModels` (§4) |
| Claude adapter (hardcoded `MODEL`) | `src/main/adapters/providers/claude.ts:10,26-51` | model from call; add `listModels` |
| OpenAI adapter (hardcoded `MODEL`) | `src/main/adapters/providers/openai.ts:10,22-45` | model from call; add `listModels` |
| Host allowlist | `src/main/adapters/providers/origins.ts:7-24` | **reused as-is** — no new host |
| Registry | `src/main/adapters/providers/index.ts:7-11` | unchanged (adds re-exports) |
| Rotation/auto-remove (D4) | `src/main/services/translate.ts:18-56` | extract shared `rotateOverKeys` (DJ5, §5) |
| Settings service | `src/main/services/settings.ts:9-33` | add sync/enable/default-model/defaults ops |
| Key store config shape + legacy handling | `src/main/config/key-store.ts:12-15,25-55,91-104` | schema evolution + migration (§6) |
| Translate IPC guard | `src/main/ipc/translate.ts:8-28` | validate `provider` + `model` shape |
| Settings IPC handlers | `src/main/ipc/settings.ts:15-40` | 4 new validated handlers |
| Preload allowlist | `src/preload/index.ts:8-14` | 4 new named methods |
| Renderer bridge | `src/renderer/src/lib/api.ts:6-12` | 4 new wrappers |
| Settings store | `src/renderer/src/stores/settings.store.ts:9-61` | models + defaults + new ops (§7) |
| Translate composable error map | `src/renderer/src/composables/use-translate.ts:6-14` | add `MODEL_SYNC_FAILED` text |
| SettingsView | `src/renderer/src/views/SettingsView.vue` | model-management UI + defaults (§7) |
| TranslateView (hardcoded `DEFAULT_CONTEXT`/`DEFAULT_TONE` init) | `src/renderer/src/views/TranslateView.vue:4,11` | provider+model selectors; init from settings |
| CSP `connect-src 'self'` | `src/main/index.ts:14-33` | **unchanged** — no new host (NFR-11) |
| Language convention (UI default = English) | `.claude/rules/language-conventions.md:31` | one-line update → Vietnamese (Epic L) |

No new route. No new outbound host. No DB.

---

## 3. IPC contract delta (`src/shared/`)

### 3.1 Channel names — `src/shared/ipc.ts:7-13`

```ts
export const IPC = {
  translateRun: 'translate:run',                          // kept, richer payload (DJ7)
  settingsGet: 'settings:get',                            // kept, richer response
  settingsAddKey: 'settings:add-key',                     // kept
  settingsRemoveKey: 'settings:remove-key',               // kept
  settingsSetActiveProvider: 'settings:set-active-provider', // kept (= default provider, FR-J5)
  settingsSyncModels: 'settings:sync-models',             // NEW — FR-J1/J10/J11
  settingsSetModelEnabled: 'settings:set-model-enabled',  // NEW — FR-J2
  settingsSetDefaultModel: 'settings:set-default-model',  // NEW — FR-J3
  settingsSetDefaults: 'settings:set-defaults',           // NEW — FR-J4 (context+tone)
} as const
```

One named channel per operation keeps the preload allowlist auditable (invariant 2). Default
**provider** reuses the existing `set-active-provider` channel (FR-J5) — no new channel for it.

### 3.2 Constants — `src/shared/providers.ts`

Add the fallback model per provider (DJ6) as the single source of truth (also serves AC-044). These
are the exact ids currently hardcoded in the adapters (`gemini.ts:10`, `claude.ts:10`, `openai.ts:10`):

```ts
export const DEFAULT_MODELS: Record<Provider, string> = {
  gemini: 'gemini-flash-latest',
  claude: 'claude-opus-4-8',
  openai: 'gpt-4o-mini',
}
```

### 3.3 Error codes — `src/shared/ipc.ts:16-23`

```ts
| 'MODEL_SYNC_FAILED'   // NEW — list-models network/4xx/5xx/malformed-body failure (NFR-13, AC-041)
```

`MISSING_API_KEY` (existing) is reused for "sync with zero keys, no network" (AC-032).
Model membership rejection uses the existing `INVALID_INPUT` (AC-038).

### 3.4 Model metadata (renderer-facing — no key material, invariant 4)

```ts
export interface ModelMetadata {
  id: string            // modelId — the value sent on TranslateRequest (DJ8)
  displayName: string   // friendly label; falls back to id when provider has none (DJ8)
  enabled: boolean      // FR-J2 — only enabled models appear in TranslateView
}
```

`ProviderMetadata` (`ipc.ts:59-63`) gains:

```ts
export interface ProviderMetadata {
  provider: Provider
  keyCount: number
  keys: KeyMetadata[]
  models: ModelMetadata[]        // NEW — synced+persisted per provider
  defaultModel: string | null    // NEW — chosen default modelId, per provider (DJ4)
}
```

`SettingsData` (`ipc.ts:69-72`) gains the global defaults (default provider = `activeProvider`):

```ts
export interface SettingsData {
  activeProvider: Provider        // = default provider (FR-J5)
  providers: ProviderMetadata[]
  defaultContext: ContextId       // NEW — FR-J4 (init value for TranslateView)
  defaultTone: ToneId             // NEW — FR-J4
}
```

### 3.5 Translate request (breaking — DJ7) — `src/shared/ipc.ts:35-41`

```ts
export interface TranslateRequest {
  text: string
  from: string
  to: string
  context: ContextId
  tone: ToneId
  provider: Provider   // NEW — DJ7; main uses this, not keyStore.getActiveProvider()
  model: string        // NEW — DJ7/DJ8; validated in main before use (AC-038)
}
```

### 3.6 Preload surface — `src/shared/ipc.ts:79-85` `Api`

```ts
export interface Api {
  translate(req: TranslateRequest): Promise<Result<TranslateData>>
  getSettings(): Promise<Result<SettingsData>>
  addKey(provider: Provider, key: string): Promise<Result<SettingsData>>
  removeKey(provider: Provider, index: number): Promise<Result<SettingsData>>
  setActiveProvider(provider: Provider): Promise<Result<SettingsData>>
  syncModels(provider: Provider): Promise<Result<SettingsData>>                          // NEW
  setModelEnabled(provider: Provider, modelId: string, enabled: boolean): Promise<Result<SettingsData>> // NEW
  setDefaultModel(provider: Provider, modelId: string): Promise<Result<SettingsData>>    // NEW
  setDefaults(context: ContextId, tone: ToneId): Promise<Result<SettingsData>>           // NEW
}
```

Every new method returns the full `SettingsData` (persist-then-return — see Q2). Still a fixed
allowlist of named methods; no `ipcRenderer`, no generic invoke (invariant 2).

---

## 4. Provider `listModels` seam (DJ2/DJ3) — `src/main/adapters/providers/`

### 4.1 Interface — `types.ts`

```ts
export interface ModelInfo { id: string; displayName: string }

export interface TranslateCall {           // + model
  text: string; from: string; to: string; context: ContextId; tone: ToneId; model: string
}

export interface TranslationProvider {
  readonly id: Provider
  translate(call: TranslateCall, apiKey: string): Promise<ProviderResult>
  listModels(apiKey: string): Promise<ModelInfo[]>   // NEW — throws ProviderError on failure
}
```

`listModels` reuses `assertAllowlisted` + `classifyHttpStatus` (same SSRF gate and D4
classification as `translate`), so rotation (DJ5) can auto-remove a 401/403 key during sync.

### 4.2 Per-provider filter (DJ3) & endpoints (reuse `PROVIDER_ORIGINS`, no new host)

| Provider | List endpoint (host already allowlisted `origins.ts:7-11`) | Filter (DJ3) | displayName (DJ8) |
|---|---|---|---|
| Gemini | `GET {origin}/v1beta/models` (key in `x-goog-api-key` header) | keep where `supportedGenerationMethods` includes `generateContent` | API `displayName` → fallback id |
| OpenAI | `GET {origin}/v1/models` (`Authorization: Bearer`) | id-prefix heuristic (e.g. starts with `gpt-`) | none → fallback id |
| Claude | `GET {origin}/v1/models` (`x-api-key` + `anthropic-version`) | all returned models are chat-capable | API `display_name` → fallback id |

Gemini has a verified live key (happy-path testable); Claude/OpenAI sync happy-path is `MANUAL`
(needs a real key) but the endpoint + filter ship for all 3 (DJ2, AC-042).

### 4.3 Model now drives the request (replaces hardcoded `MODEL`)

- **Gemini** (`gemini.ts:11`): build `ENDPOINT = ${origin}/v1beta/models/${encodeURIComponent(call.model)}:generateContent`,
  then `assertAllowlisted(ENDPOINT)` (belt-and-suspenders — origin is still constant, `call.model`
  is already validated in main per §5, and encoded so it cannot break out of the path). This is the
  path-injection surface AC-038 guards.
- **Claude / OpenAI**: `model: call.model` in the JSON body (no URL impact).
- The old module-level `MODEL` constants are removed; `DEFAULT_MODELS` (§3.2) is the fallback source.

---

## 5. Main — validation, rotation reuse, services

### 5.1 Model trust-boundary validation (AC-038, FR-J9)

Add to `key-store.ts` (config-aware, main-only):

```ts
// A requested model is allowed iff it is in the provider's enabled synced set;
// when the provider has NOT been synced yet, only the hardcoded fallback is accepted
// (DJ6) — an arbitrary/`../`-bearing string is always rejected.
export function isModelAllowed(provider: Provider, model: string): boolean {
  const enabled = getModels(provider).filter((m) => m.enabled)
  if (enabled.length > 0) return enabled.some((m) => m.id === model)
  return model === DEFAULT_MODELS[provider]
}
```

- **translate service** (`services/translate.ts:53-56`): use `req.provider` (not
  `getActiveProvider()`); if `!keyStore.isModelAllowed(req.provider, req.model)` → return
  `INVALID_INPUT` **before** any adapter/URL/prompt work.
- **set-default-model service**: reject a modelId not in the provider's **enabled** set → `INVALID_INPUT`.
- Model membership needs config, so it lives in the service (still main); the IPC guard only checks
  shape (`isProvider(provider)` + `model` non-empty string).

### 5.2 Rotation reuse (DJ5) — extract from `translate.ts:29-50`

Extract the key loop into a generic helper (unit-testable, no Electron/IPC types) so **sync and
translate share the exact D4 behavior**:

```ts
// rotateOverKeys(provider, store, attempt): tries keys in order; ProviderError.kind==='permanent'
// removes the key (401/403/permanent quota, D4); 'temporary' keeps it and advances. Returns the
// first success, or an outcome discriminating exhausted (array drained) vs unavailable (keys kept).
```

- `runTranslation` becomes a thin wrapper mapping the outcome to `MISSING_API_KEY` /
  `ALL_KEYS_EXHAUSTED` / `PROVIDER_UNAVAILABLE` / success (unchanged AC-006/007/008/009 behavior).
- `syncModels(provider)`: if `getKeys(provider).length === 0` → `MISSING_API_KEY` (no network,
  AC-032); else `rotateOverKeys(provider, store, (key) => registry[provider].listModels(key))`; on
  success persist (merge) + return `SettingsData`; on any list failure → `MODEL_SYNC_FAILED`
  (generic message, no stack/path/secret — AC-041).

### 5.3 Sync persistence & merge (Q2/Q5)

On successful sync, `key-store.setModels(provider, fetched)`:
- **Preserve** the `enabled` flag of models already present (by id) across re-syncs.
- **New** models default `enabled: true` (user immediately has choices — see Q5).
- Drop models no longer returned by the provider; if the current `defaultModel` disappears or is
  disabled, reset it to `null` (TranslateView then falls back to first enabled / DEFAULT_MODELS).

### 5.4 IPC handlers — `src/main/ipc/settings.ts` (validate every arg, invariant 3)

- `sync-models`: `isProvider(provider)` else `INVALID_PROVIDER`.
- `set-model-enabled`: `isProvider`; `modelId` non-empty string **and** belongs to the provider's
  synced set; `enabled` is boolean — else `INVALID_INPUT`.
- `set-default-model`: `isProvider`; `modelId` in the **enabled** set (§5.1) — else `INVALID_INPUT`.
- `set-defaults`: `isContextId(context)` + `isToneId(tone)` — else `INVALID_INPUT`.
- `translate` guard (`ipc/translate.ts:8-20`): add `isProvider(r.provider)` +
  `typeof r.model === 'string' && r.model.length > 0` (membership check stays in the service, §5.1).

---

## 6. Config schema evolution — `src/main/config/key-store.ts` (back-compat, NFR-14/AC-043)

Recommended shape (Q1 = B: additive siblings, keys array untouched → minimal migration):

```ts
interface StoredModel { id: string; displayName: string; enabled: boolean }
interface ConfigShape {
  activeProvider: Provider
  providers: Record<Provider, string[]>              // UNCHANGED — legacy files read as-is
  models?: Record<Provider, StoredModel[]>           // NEW — missing → {} per provider
  defaultModel?: Record<Provider, string | null>     // NEW — missing → null per provider
  defaultContext?: ContextId                         // NEW — missing → DEFAULT_CONTEXT
  defaultTone?: ToneId                               // NEW — missing → DEFAULT_TONE
}
```

`readConfig()` (`key-store.ts:38-55`) gains defensive parsing for each new optional field (validate
element shape; unknown → safe default), mirroring the existing `parseProviders` discipline. A legacy
`{ activeProvider, providers }` file (or a scaffold `{ apiKey }` file, already discarded at
`key-store.ts:45`) loads with empty models + null defaults + constant context/tone → no error,
first-run behavior (AC-043). New store fns: `getModels`, `setModels` (merge, §5.3), `setModelEnabled`,
`getDefaultModel`, `setDefaultModel`, `getDefaults`, `setDefaults`, `isModelAllowed`. `getMetadata()`
(`key-store.ts:91-104`) extended to emit `models`, per-provider `defaultModel`, and global
`defaultContext`/`defaultTone`. File stays `<userData>/config.json`, `mode 0o600`.

---

## 7. Renderer

- **`settings.store.ts`** (Q3 = A: extend, not a new store): `apply()` also stores per-provider
  `models` + `defaultModel` and global `defaultContext`/`defaultTone`; add `syncModels`,
  `setModelEnabled`, `setDefaultModel`, `setDefaults` (all via `run()`), a per-provider
  `syncing` flag for the button state, and getters `enabledModelsFor(provider)` and
  `defaultModelFor(provider)` (falls back to first enabled → `DEFAULT_MODELS[provider]`, DJ6).
- **`lib/api.ts`**: 4 thin wrappers over the new `window.api` methods.
- **`use-translate.ts:6-14`**: add `MODEL_SYNC_FAILED` to `ERROR_TEXT` (Vietnamese copy).
- **SettingsView**: per provider — a **"Đồng bộ model"** button (disabled while `syncing` or when
  `keyCount === 0`), a list of synced models each with an enable/disable **toggle** and displaying
  `displayName`, and a **default-model** `<select>` over the enabled set. A global section with
  **default context** + **default tone** selectors (and the existing active-provider selector now
  labeled default provider). All strings from the copy module; no hardcoded hex — Tailwind/`useTheme()`.
- **TranslateView** (`:4,11`): add **provider** + **model** `<select>` (option label = `displayName`,
  value = `modelId` — DJ8). Init `provider` = `settings.activeProvider`, `model` =
  `settings.defaultModelFor(provider)`, `context`/`tone` = `settings.defaultContext`/`defaultTone`
  (replacing the hardcoded `DEFAULT_CONTEXT`/`DEFAULT_TONE` init at `:11`). Watch provider → reload
  the model list (enabled models for that provider, else the fallback). Send `provider` + `model` on
  the request. Guard Translate when the chosen provider has no key.

### Epic L — centralized Vietnamese copy (DJ1, FR-L1, AC-045)

- New `src/renderer/src/lib/copy.ts` exporting a frozen `COPY` object grouped by view
  (`COPY.settings.*`, `COPY.translate.*`, `COPY.common.*`) + the `ERROR_TEXT` map moves here (or
  imports from here) so all user-facing text is in one place. No per-component literals.
- **One-line** update to `.claude/rules/language-conventions.md:31`: record UI default = **tiếng
  Việt**, centralized in the copy module (no multi-locale i18n yet).

---

## 8. Design decisions — questions for the user (AskUserQuestion unavailable → numbered, with recommendation)

### Q1 — Config schema for model metadata
| Option | Pros | Cons |
|---|---|---|
| A. Nest per-provider `{ keys, models, defaultModel }` + global defaults | cohesive per-provider object | changes `providers` value type → migration (string[] vs object detection); more churn to key-store + tests |
| **B. Keep `providers: Record<Provider,string[]>`; add sibling `models` / `defaultModel` / `defaultContext` / `defaultTone` maps** | additive, legacy files read unchanged, smallest migration surface (NFR-14) | provider data split across sibling maps |
**Recommend B** — minimal migration risk, back-compat almost free, keys code path untouched.

### Q2 — Sync IPC return
| Option | Pros | Cons |
|---|---|---|
| **A. Persist synced models to config, then return full `SettingsData`** | consistent with every other settings channel; enabled flags survive restart; single source in config | one config write per sync |
| B. Return freshly-fetched `{id,displayName}[]` only; renderer merges/persists later | fewer writes | inconsistent surface; enabled state not durable; needs a second call to persist |
**Recommend A.**

### Q3 — Renderer store shape
| Option | Pros | Cons |
|---|---|---|
| **A. Extend existing `settings.store`** | already holds providers metadata + activeProvider; one `refresh()`; no cross-store sync | store grows |
| B. New `models.store` | narrower files | duplicate refresh/error plumbing; must keep two stores consistent |
**Recommend A.**

### Q4 — New models' default enabled state on (re)sync
| Option | Pros | Cons |
|---|---|---|
| **A. New models default `enabled: true`; preserve existing toggles on re-sync** | user has choices immediately; toggles are sticky | a fresh sync enables everything filtered-in |
| B. New models default `enabled: false` | opt-in, smaller TranslateView list | user must enable before first use; extra clicks |
**Recommend A** (preserve prior enabled flags by id across re-syncs either way).

> Not a question — confirmations baked into the plan per FR/DJ: default **provider** reuses
> `activeProvider` (FR-J5, no new field); fallback models = the three ids already in the adapters
> (DJ6); no new outbound host / CSP change (NFR-11); Vietnamese copy centralized (DJ1).

---

## 9. Task breakdown (ordered, ~1 commit each) + AC coverage

| # | Task | Files (new / *edit*) | AC | Verification |
|---|---|---|---|---|
| T1 | Shared: `DEFAULT_MODELS`; `ModelMetadata`; extend `ProviderMetadata`/`SettingsData`; `TranslateRequest` + `provider`/`model`; new channels; `MODEL_SYNC_FAILED`; `Api` methods | *`src/shared/providers.ts`*, *`src/shared/ipc.ts`* | AC-044 (single source), sets up 031-043 | `pnpm typecheck` |
| T2 | Adapters: add `listModels`+`ModelInfo` to interface; `model` on `TranslateCall`; per-provider list endpoint + DJ3 filter + displayName; drive translate `model` from call (Gemini URL encode+assert) | *`adapters/providers/types.ts,gemini.ts,claude.ts,openai.ts,index.ts`* | AC-031,037,038,039,042 | unit: filter per DJ3; origin asserted; Gemini quality `MANUAL` |
| T3 | Key store: schema evolution + back-compat parse; `getModels/setModels(merge)/setModelEnabled/getDefaultModel/setDefaultModel/getDefaults/setDefaults/isModelAllowed`; extend `getMetadata` | *`config/key-store.ts`* | AC-033,034,035,043,044 | unit: legacy config loads; merge keeps enabled; `isModelAllowed` rejects `../`/unknown |
| T4 | Services: extract `rotateOverKeys` (DJ5); `syncModels` (MISSING_API_KEY / MODEL_SYNC_FAILED); model validation in translate (`req.provider`+`isModelAllowed`); settings ops (enable/default-model/defaults) | *`services/translate.ts`*, *`services/settings.ts`* (+`rotation.ts` new) | AC-032,033,034,035,037,038,041 | unit with fake provider: sync rotation removes 401 key; unknown model → INVALID_INPUT; no-key → MISSING_API_KEY |
| T5 | IPC handlers: 4 new validated settings handlers; translate guard validates `provider`+`model` shape | *`ipc/settings.ts`*, *`ipc/translate.ts`*, *`ipc/index.ts`* (unchanged) | AC-032,033,034,035,038 | unit: each handler rejects malformed args |
| T6 | Preload allowlist + renderer bridge: 4 new named methods | *`preload/index.ts`*, *`renderer/src/lib/api.ts`* | invariant 2 | `pnpm typecheck`; allowlist review |
| T7 | Renderer store: models/defaults state + `syncModels/setModelEnabled/setDefaultModel/setDefaults` + `syncing` + getters | *`stores/settings.store.ts`* | AC-033,034,035,036 | unit (Vitest) on store getters/actions |
| T8 | SettingsView: sync button, enable/disable toggles, default-model select, default context/tone/provider selectors | *`views/SettingsView.vue`* | AC-031,032,033,034,035,041 | `pnpm dev` manual |
| T9 | TranslateView: provider+model selectors (displayName/modelId), init from defaults, reload on provider change, send provider+model | *`views/TranslateView.vue`* | AC-035,036,037,043 | `pnpm dev` manual |
| T10 | Epic L: centralized VN copy module; wire Settings/Translate + `use-translate` error map; 1-line `language-conventions.md` | `renderer/src/lib/copy.ts` (new), *views*, *`use-translate.ts`*, *`language-conventions.md`* | AC-045 | grep: no stray literals; no hex; `pnpm dev` |
| T11 | Unit tests: adapters filter, key-store migration+merge+`isModelAllowed`, rotation-reuse for sync, IPC validation, store | `*.test.ts` beside sources | AC-031,032,033,034,035,037,038,039,041,042,043,044 | `pnpm test` |

Order: T1 (contract) unblocks all; T2/T3 parallel after T1; T4 after T2+T3; T5 after T4; T6 after T5;
T7 after T6; T8/T9 after T7; T10 alongside T8/T9; T11 verifies throughout.

### AC-ID coverage (AC-031 … AC-045 — every AC maps to ≥1 task)

| AC | Tasks | Verification |
|---|---|---|
| AC-031 (sync Gemini, metadata to renderer, key stays in main) | T2,T8 | `MANUAL` (real Gemini key): sync returns `{id,displayName}`; grep confirms no key in payload |
| AC-032 (sync, zero keys → MISSING_API_KEY, no network) | T4,T5,T8 | unit: empty keys → MISSING_API_KEY, adapter not called |
| AC-033 (enable/disable persists; only enabled show in TranslateView) | T3,T4,T5,T7,T9 | unit persist + `pnpm dev` toggle → TranslateView list |
| AC-034 (default model per provider persists + inits TranslateView) | T3,T4,T5,T7,T9 | unit + `pnpm dev` |
| AC-035 (default context/tone init TranslateView) | T3,T4,T7,T9,T10 | unit + `pnpm dev` reopen view |
| AC-036 (provider+model selectors, init from defaults, reload on provider change) | T7,T9 | `pnpm dev` |
| AC-037 (request carries provider+model; main validates enabled; adapter uses chosen model) | T2,T4,T5 | unit; quality `MANUAL` |
| AC-038 (trust boundary: forged/`../` model → INVALID_INPUT, never in URL/prompt) | T2,T3,T4,T5,T11 | unit: `isModelAllowed` rejects; Gemini URL encoded+asserted |
| AC-039 (SSRF: list-models only to `ALLOWED_ORIGINS`; renderer stays `connect-src 'self'`) | T2 | unit `assertAllowlisted`; CSP unchanged (`index.ts:31`) |
| AC-040 (secret: no key in any sync/model/translate payload/state/log) | T2,T3,T4,T6,T11 | grep IPC/renderer/log surface; metadata-only |
| AC-041 (list-models error → MODEL_SYNC_FAILED, generic message) | T2,T4,T8 | unit: network/4xx/malformed → MODEL_SYNC_FAILED |
| AC-042 (all 3 providers via one interface; Gemini verified, Claude/OpenAI MANUAL) | T2,T11 | unit per-provider filter; Claude/OpenAI happy-path `MANUAL` |
| AC-043 (back-compat config; unsynced → hardcoded fallback) | T3,T9 | unit legacy load; `pnpm dev` unsynced provider uses `DEFAULT_MODELS` |
| AC-044 (single-source constants) | T1,T3 | one-place edit test; `DEFAULT_MODELS` in `providers.ts` |
| AC-045 (UI tiếng Việt from one copy module; no stray literals; no hex) | T10 | grep for literals/hex; `pnpm dev` visual |

---

## 10. Security invariants — impact (per §"When touching IPC/preload/networking")

| # | Invariant | Impact & preservation |
|---|---|---|
| 1 | Context isolation / sandbox | Untouched (`index.ts:44-49`). |
| 2 | **Preload allowlist** | **Touched** — +4 named methods (`syncModels`, `setModelEnabled`, `setDefaultModel`, `setDefaults`); still no `ipcRenderer`/generic invoke. |
| 3 | **Validate every IPC arg** | **Touched** — new args (`provider`, `modelId`, `enabled`, `context`, `tone`, `model`) validated in handlers; model **membership** re-checked in the service via `isModelAllowed` before any URL/prompt use. |
| 4 | **Secret in main** | **Central risk** — `listModels(apiKey)` runs in main; the key never crosses IPC; renderer receives only `{id,displayName,enabled}`. AC-040. |
| 5 | Path confinement | Not newly exercised (no renderer fs path); Gemini model is URL-**path** input → validated + `encodeURIComponent` + `assertAllowlisted` (treated under invariant 3/7). |
| 6 | Navigation + CSP | **Unchanged** — `connect-src 'self'` (`index.ts:31`); no new host (NFR-11); navigation guards intact. |
| 7 | **No SSRF** | **Touched** — list-models egress only to `ALLOWED_ORIGINS` (`origins.ts:13`), asserted in each adapter; endpoint origins are constants; model is validated before it enters the Gemini path. AC-039. |
| 8 | No dynamic exec / v-html | Model list + reply parsed with `JSON.parse` + guards; renderer renders `displayName`/text as `{{ }}`, no `v-html`. |

---

## 11. Risks / open questions

- **Q1–Q4 (§8)** — RESOLVED per user (Q1=B, Q2=A, Q3=A, Q4=A). Rest are FR/DJ-locked.
- **Claude/OpenAI list-models contract** (exact path, auth header, response field names,
  `display_name` presence) must be confirmed against live docs during T2 — happy path is `MANUAL`
  (DJ2). Gemini `/v1beta/models` + `supportedGenerationMethods` is the verified path.
- **Re-sync churn**: if a provider drops the current `defaultModel`, we reset to `null` and fall
  back (DJ6) — **ACCEPTED by user 2026-07-29** (no stale-default warning needed).
- **AC-037 / translation quality** is inherently `MANUAL` (needs a real key per provider).

---

## 12. Handoff summary for Dev (after approval)

- Build order T1 → T11 (§9); T2/T3 parallel after T1.
- Freeze the contract in `src/shared/` first (T1); code both sides against it.
- `TranslateRequest` breaking change (DJ7): `provider` + `model` required; main uses `req.provider`,
  not `getActiveProvider()`, and rejects a model failing `isModelAllowed` with `INVALID_INPUT`.
- Sync reuses the extracted `rotateOverKeys` (DJ5) — 401/403 removes the key exactly like translate.
- Key never leaves `key-store.ts`/adapter args; renderer gets `{id,displayName,enabled}` only.
- No new outbound host; `connect-src 'self'` stays; Gemini model is validated + `encodeURIComponent`d
  before the URL is built and `assertAllowlisted` still runs.
- All copy from `lib/copy.ts` (Vietnamese, DJ1); no hardcoded hex — Tailwind/`useTheme()`.
- Verification loop before any "done": `pnpm typecheck && pnpm lint && pnpm test`; `pnpm build`
  (shared touches both bundles); manual `pnpm dev` + invariant re-check for T2/T5/T6 (IPC/preload/
  networking) per `verification-loop.md`.
