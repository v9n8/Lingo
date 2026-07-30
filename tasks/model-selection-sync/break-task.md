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

> Build order note: T10's copy module was created before T8/T9 (the views import
> COPY/ERROR_TEXT). The `language-conventions.md` one-line edit shipped with the
> copy-module commit. Everything else followed the plan order.

| # | Task | Status | Notes |
|---|------|--------|-------|
| T1 | Shared: `DEFAULT_MODELS`, `ModelMetadata`, extend `ProviderMetadata`/`SettingsData`, `TranslateRequest` + provider/model, channels, `MODEL_SYNC_FAILED`, `Api` | done | breaking contract |
| T2 | Adapters: `listModels` + `ModelInfo`, `model` on `TranslateCall`, per-provider filter + displayName, drive translate model from call | done | Gemini URL encoded+asserted |
| T3 | Key store: schema evolution + back-compat parse; model/default fns; `isModelAllowed`; extend `getMetadata` | done | |
| T4 | Services: extract `rotateOverKeys`; `syncModels`; model validation in translate; settings ops | done | |
| T5 | IPC handlers: 4 new validated settings handlers; translate guard validates provider+model | done | |
| T6 | Preload allowlist + renderer bridge: 4 new named methods | done | fixed named allowlist |
| T7 | Renderer store: models/defaults state + actions + syncing + getters | done | |
| T8 | SettingsView: sync button, toggles, default-model select, default context/tone/provider | done | |
| T9 | TranslateView: provider+model selectors, init from defaults, reload on provider change | done | |
| T10 | Epic L: centralized VN copy module; wire views + error map; 1-line language-conventions | done | |
| T11 | Unit tests: adapters filter, key-store migration/merge/isModelAllowed, rotation reuse, IPC validation, store | done | |

## Verification results (run this turn, after T11)

- `pnpm typecheck` — 0 errors (node tsc + vue-tsc).
- `pnpm lint` — 0 errors.
- `pnpm test` — 9 files, **56 passed** (was 32 pre-CR).
- `pnpm build` — electron-vite production build succeeded (main/preload/renderer bundles).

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

## Security invariant re-check (IPC / preload / networking / config touched)

Static re-check against `security.md`; a live `pnpm dev` GUI smoke could not be
run in this environment (no display / no real key) and is left for QA.

1. Context isolation/sandbox/nodeIntegration — UNCHANGED (`src/main/index.ts:44-49`).
2. Preload allowlist — +4 named methods only; still no raw `ipcRenderer`, no
   generic `invoke` (`src/preload/index.ts`).
3. Every new IPC arg validated in main — translate guard checks `isProvider` +
   non-empty `model`; the 4 settings handlers check provider/modelId/enabled/
   context/tone shape; model **membership** re-checked in the service via
   `isModelAllowed` before any URL/prompt use (AC-038 unit-tested).
4. Secret in main — `listModels(apiKey)` runs in main; renderer receives only
   `{id,displayName,enabled}`. `getMetadata` carries no key value (AC-040 unit
   test asserts the serialized metadata excludes a stored key).
5. Path confinement — Gemini model is the only renderer-derived value reaching a
   URL path; it is `encodeURIComponent`'d + `assertAllowlisted` + gated by
   `isModelAllowed` (rejects `../`, AC-038).
6. Navigation + CSP — UNCHANGED; renderer stays `connect-src 'self'`
   (`src/main/index.ts:31`); no new host (NFR-11).
7. No SSRF — list-models egress uses the same `assertAllowlisted` against the
   constant `ALLOWED_ORIGINS`; the 3 provider hosts were already allowlisted.
8. No dynamic exec / v-html — model list + reply parsed with `JSON.parse` +
   guards; `displayName`/text rendered via `{{ }}`, no `v-html`.
