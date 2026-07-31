# Requirements — ai-settings-config-lingo: Config in .lingo, remove Claude, AI settings UX

## Context
- Issue: (none)
- Process(es) touched: **main** (`src/main/config/paths.ts`, `key-store.ts`; `src/main/adapters/providers/*`; `src/main/ipc/settings.ts`, `src/main/services/settings.ts`), **preload** (`src/preload/index.ts`), **renderer** (`src/renderer/src/views/SettingsView.vue`, `stores/settings.store.ts`), **shared** (`src/shared/providers.ts`, `src/shared/ipc.ts`).
- Trust boundary: reading/writing the API-key config file and deleting a model are privileged fs operations that run only in **main**, behind validated IPC. The API key never crosses IPC into the renderer (security.md invariant 4). Any fs path stays confined to the `.lingo` root via `resolveLingoPath` (invariant 5).

## Problem
The API-key config currently lives at `<userData>/config.json`, separate from the `.lingo` local-data root; we want all config consolidated under `.lingo`. Claude is no longer used and should be removed to shrink the provider surface. The AI settings screen renders every provider and every model flat, which is noisy with multiple providers/models — users need collapsible sections and the ability to delete a model outright (today only enable/disable exists).

## User Stories
- US-1: As a user, I want all configuration files under `.lingo` so the app's local data lives in one place.
- US-2: As a user, I don't want Claude in the AI provider list because I don't use it.
- US-3: As a user, I want to collapse/expand each provider's settings and its model list so the Settings screen stays uncluttered.
- US-4: As a user, I want to permanently delete a model (not just disable it) so my model list stays clean.

## Functional Requirements
- FR-1: Main reads/writes the API-key config at `<userData>/.lingo/config.json` (instead of `<userData>/config.json`), creating the `.lingo` directory if missing and preserving file mode `0o600`. No automatic migration of any pre-existing file — the user moves their old file manually.
- FR-2: Remove `'claude'` from the `Provider` type, `PROVIDERS`, `PROVIDER_OPTIONS`, and `DEFAULT_MODELS` in `src/shared/providers.ts`.
- FR-3: Remove `claude` from `providerRegistry` and the origins allowlist; delete the `claude.ts` adapter.
- FR-4: Each provider section in `SettingsView` has an expand/collapse toggle for that provider's settings block.
- FR-5: Each provider's available-models list has its own expand/collapse toggle.
- FR-6: Each model has a **delete** action (in addition to the existing enable/disable checkbox), with a confirmation step before deletion.
- FR-7: Add an IPC channel `settings:delete-model` + a named preload method + a store action + a main handler that validates `provider` and `modelId`, backed by a `key-store.removeModel`. Deleting a model that is the provider's `defaultModel` clears `defaultModel` (same as the current disable behavior).
- FR-8: A deleted model is recorded in a per-provider tombstone list; `syncModels` does NOT re-add a model that is in the tombstone.

## Non-Functional Requirements
- NFR-1 (Security): all fs operations (config read/write, model delete) happen only in main; any derived path is confined to the `.lingo` root; the API key never crosses IPC (invariants 4, 5).
- NFR-2 (Security): the `settings:delete-model` handler validates argument type/shape — `provider` must be a valid `Provider`, `modelId` a non-empty string — before acting (invariant 3).
- NFR-3 (Error handling): failures return the envelope `{ ok: false, error: { code, message } }` with no path/stack leakage; the renderer switches on `code`, not the message.
- NFR-4 (Theming): all new controls (toggles, delete button) use Tailwind tokens / `useTheme()`, no hardcoded hex, and render correctly in light and dark.
- NFR-5 (UX): expand/collapse defaults to collapsed on app open and its state is in-memory only (resets on restart).

## Acceptance Criteria
- AC-001: GIVEN the app is running WHEN main reads or writes the API-key config THEN it uses `<userData>/.lingo/config.json` (created if missing), with file mode `0o600`, and no key value crosses IPC.
- AC-002: GIVEN the Settings view is open WHEN the provider list renders THEN only Gemini and OpenAI appear; Claude is absent.
- AC-003: GIVEN a translate/list-models request WHEN main resolves the provider THEN `'claude'` is not a valid `Provider` and `providerRegistry` has no claude entry (typecheck passes and `isProvider('claude')` returns false).
- AC-004: GIVEN the Settings view WHEN the user clicks a provider's toggle THEN that provider's settings block shows/hides; the default state on app open is collapsed (in-memory, resets on restart).
- AC-005: GIVEN a provider with models WHEN the user clicks the models toggle THEN the model list shows/hides.
- AC-006: GIVEN a provider's model list WHEN the user clicks delete on a model and confirms THEN the renderer calls `window.api.deleteModel()`, main validates `provider`+`modelId` and removes it, and the model disappears from the list.
- AC-007: GIVEN a model that is the provider's `defaultModel` WHEN it is deleted successfully THEN `defaultModel` is cleared.
- AC-008: GIVEN a model has been deleted WHEN the user clicks sync models THEN that model is NOT re-added (it is in the tombstone).
- AC-009: GIVEN main fails to delete (invalid provider/model) WHEN the renderer calls deleteModel THEN main returns `{ ok: false, error: { code, message } }`, the UI shows a friendly error, and nothing crashes.
- AC-010: GIVEN light and dark themes WHEN the toggles and delete button render THEN they use theme tokens (no hardcoded hex) and display correctly in both.

## Out of scope
- Automatic migration of an existing `<userData>/config.json` into `.lingo` (user moves it manually).
- Runtime clean-up / fallback logic for stored Claude data (clean-slate: no existing Claude data to handle).
- Adding new providers or manually adding a model.
- UI-language / i18n work.
- Encrypting the config with `safeStorage` (config file stays gitignored as today).
- A "restore deleted model" UI.

## Open questions
- None (Q1–Q4 resolved: no auto-migrate; Claude removed clean-slate; delete uses tombstone; expand/collapse defaults collapsed, in-memory).
