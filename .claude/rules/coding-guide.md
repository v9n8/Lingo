# Coding Guide

General principles for this repo. Stack: Electron + Vue 3 / Vite / TypeScript strict, three processes (`src/main/`, `src/preload/`, `src/renderer/`) + shared types (`src/shared/`). See `architecture.md` for layering.

## Quality priorities

**Security ≥ Type safety ≥ Error handling** > Reusability > Performance > Maintainability. Security comes first because the renderer is untrusted and main holds the API key, filesystem access, and network egress — see `security.md`.

## Universal principles

### KISS
- Simplest solution that meets the requirement. Avoid premature abstraction (Rule of Three — abstract at ≥3 real uses).
- Flat over deeply nested (max ~3 levels — use early return). Composition over inheritance.

### DRY
- Extract a shared helper/composable/service when a pattern appears ≥3 times.
- Centralize constants/enums — no repeated magic strings. IPC channel names live in `src/shared/ipc.ts`, not scattered as string literals.

### SRP
- 1 function = 1 thing. If the description needs "and", split it.
- Keep feature logic out of presentational components (renderer) and out of IPC handlers (main).

### YAGNI
- Implement exactly what the task asks. No "just in case" params, no speculative abstractions. There is no database and no server — don't add one.

## TypeScript (both sides)

- **Strict mode on. No `any`** — narrow `unknown` with a type guard, don't cast blindly. If `any` is truly unavoidable, add `// any: <reason>`.
- Types shared between main and renderer live in `src/shared/` — a single source of truth for the IPC contract.

## Renderer (Vue 3)

Layering: View → Composable / Store → preload bridge (`window.api.*`). See `architecture.md`.

- **Business logic in composables / Pinia stores, never in components.** Components render props + emit events + call composables.
- Talk to main **only through the preload bridge** (`window.api.*`). Never use `ipcRenderer` directly, never `fetch` or Node APIs from the renderer.
- **No hardcoded hex colors** — use Tailwind tokens / the `useTheme()` composable so light/dark stay consistent.
- Prefer `<script setup lang="ts">` + Composition API. Type component props/emits.
- Never render untrusted HTML: no `v-html` with API/user content (see `security.md` invariant 8).

## Main (Node)

Layering: `ipc → services → adapters`. See `architecture.md`.

- **IPC handlers** (`src/main/ipc/`) validate input and call a service. No business rules, no direct network/fs beyond delegating.
- **Services** hold business rules; they contain **no Electron/IPC types** (`ipcMain`, `BrowserWindow`, `event`) so they stay unit-testable.
- **Adapters** are the only place that touch the network (translate API) or the filesystem (config file).
- **Every IPC argument is validated** before use (type, shape, range, path safety). The renderer is untrusted.
- **Secrets stay in main** — read the API key from the config file; never pass it to the renderer.
- Outbound requests go only to the **allowlisted translate host** (no SSRF).

## Error handling

- **Never swallow errors** — empty `catch` / `catch {}` that hides the cause is prohibited.
- **Main → renderer:** return a structured result `{ ok: false, error: { code, message } }`. Never let a raw exception, stack trace, or filesystem path cross IPC. Map known failures to a stable `code` the renderer can switch on (e.g. `MISSING_API_KEY`, `TRANSLATE_FAILED`, `INVALID_INPUT`).
- **Renderer:** surface failures to the user (friendly UI text); don't fail silently. Switch on the error `code`, don't string-match the message.

## Naming

- Variables/functions describe purpose: `translateText()` / `loadApiKey()`, not `doStuff()` / `getData()`.
- Booleans: `is`/`has`/`should` prefix.
- Constants: `UPPER_SNAKE_CASE`. Types/interfaces/components: `PascalCase`. Functions/vars: `camelCase`.
- Files: `kebab-case.ts`; Vue components `PascalCase.vue`; composables `use-*.ts` exporting `useX()`; Pinia stores `*.store.ts`.
- IPC channels: namespaced strings in `src/shared/ipc.ts`, e.g. `translate:run`, `settings:get`.

## Comments

- **Fewer comments, not more.** Clear names + small functions beat a comment. Redundant comments that restate the code are clutter — delete them.
- Comment **why**, not what. Reserve comments for the non-obvious: a security rationale (why a path is confined, why a host is allowlisted), an edge case, or a workaround with its reason.
- Never narrate the code line-by-line, and never restate the signature/type or an obvious assignment.
- Keep any comment **short and in English**.
- No commented-out code "for later" — git remembers.
- No `TODO:` for unrequested features — log as tech debt instead.

## Reuse discipline

Search before creating — check `src/renderer/src/composables/`, `components/`, `stores/`, `lib/` (renderer) and `src/main/services/`, `adapters/`, `src/shared/` (main/shared) for an existing helper before adding a new one.

## Verification

See `verification-loop.md`. Don't claim "done" / "lint clean" / "build passes" / "tests pass" without running it this turn.
