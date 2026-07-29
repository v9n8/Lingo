# Break-task — Model selection & sync + UI tiếng Việt (Epic J + Epic L)

> Dev tracking for `tasks/model-selection-sync/plan.md` (T1…T11). Branch:
> `feature/multi-provider-translate`. Requirements FROZEN (AC-031…AC-045).

## Verification note (breaking contract)

T1 is a breaking shared-contract change (`TranslateRequest` + `SettingsData` +
`Api`). The tree only typechecks clean once every consumer (T2…T10) is migrated,
so `pnpm typecheck` is expected RED between T1 and T10 and is run green at the
end. Each task's own logic is unit-tested in T11; the full loop
(`typecheck && lint && test && build`) is the gate before "all done".

## Tasks

| # | Task | Status | Commit | Notes |
|---|------|--------|--------|-------|
| T1 | Shared: `DEFAULT_MODELS`, `ModelMetadata`, extend `ProviderMetadata`/`SettingsData`, `TranslateRequest` + provider/model, channels, `MODEL_SYNC_FAILED`, `Api` | pending | | |
| T2 | Adapters: `listModels` + `ModelInfo`, `model` on `TranslateCall`, per-provider filter + displayName, drive translate model from call | pending | | |
| T3 | Key store: schema evolution + back-compat parse; model/default fns; `isModelAllowed`; extend `getMetadata` | pending | | |
| T4 | Services: extract `rotateOverKeys`; `syncModels`; model validation in translate; settings ops | pending | | |
| T5 | IPC handlers: 4 new validated settings handlers; translate guard validates provider+model | pending | | |
| T6 | Preload allowlist + renderer bridge: 4 new named methods | pending | | |
| T7 | Renderer store: models/defaults state + actions + syncing + getters | pending | | |
| T8 | SettingsView: sync button, toggles, default-model select, default context/tone/provider | pending | | |
| T9 | TranslateView: provider+model selectors, init from defaults, reload on provider change | pending | | |
| T10 | Epic L: centralized VN copy module; wire views + error map; 1-line language-conventions | pending | | |
| T11 | Unit tests: adapters filter, key-store migration/merge/isModelAllowed, rotation reuse, IPC validation, store | pending | | |

## MANUAL (needs a real key — cannot be verified in this env)

- AC-031: Gemini live sync happy-path (returns `{id,displayName}`; key stays in main).
- AC-037: translation quality with chosen model, per provider.
- AC-042: Claude/OpenAI list-models happy-path. Endpoint/filter ship for all 3.

## Assumptions to confirm (Claude/OpenAI list-models)

- Claude: `GET /v1/models`, headers `x-api-key` + `anthropic-version: 2023-06-01`,
  response `{ data: [{ id, display_name }] }`. GROUNDED on the claude-api skill
  reference (Models API) — treat as verified-by-docs, MANUAL for a live key.
- OpenAI: `GET /v1/models`, header `Authorization: Bearer`, response
  `{ data: [{ id }] }` (no display_name field → fallback to id), filter id-prefix
  `gpt-`. UNVERIFIED in this env — isolated in commented constants at the top of
  `openai.ts`; MANUAL.

## Security invariant re-check (to fill at the end)

- (pending)
