# Code Review — Model selection & sync + UI tiếng Việt (Epic J + L)

> Gate before PR. Branch `feature/multi-provider-translate`, 11 commits T1…T11
> (ff7732d…99194b7). Reviewed against `.claude/rules/` + `tasks/model-selection-sync/`
> {requirements, plan, break-task, test-checklist}.md.

## Verdict: **APPROVED**

Zero block, zero major findings. All 8 Electron invariants hold; the renderer-supplied
`model` is validated in main before it can reach the Gemini URL path or any prompt; no
key material crosses IPC. Verification green (run this turn — see below). AC-031…AC-045
covered by code in the diff (5 remain runtime-`MANUAL`: 031/036/037/042/045 — need a real
key or a display; the supporting code is present and correct).

## Verification (run this turn — not trusting QA)

| Command | Result |
|---|---|
| `pnpm typecheck` | **0 errors** (tsc node + vue-tsc web) |
| `pnpm lint` | **0 errors** |
| `pnpm test` | **56 passed** / 9 files, 0 failed |
| `pnpm build` | **succeeded** (main 27.92 kB, preload 1.55 kB, renderer bundles) |

## Security — the 8 invariants (against the diff)

| # | Invariant | Result |
|---|---|---|
| 1 | Context isolation / sandbox / nodeIntegration | PASS — `main/index.ts:46-48` unchanged, all correct |
| 2 | Preload allowlist | PASS — `preload/index.ts:8-19` fixed named methods (+4 new); no raw `ipcRenderer`, no generic `invoke` |
| 3 | Validate every IPC arg | PASS — translate guard (`ipc/translate.ts:8-25`) + 4 settings handlers (`ipc/settings.ts`) check type/shape/range; model **membership** re-checked in the service (`isModelAllowed`) before any URL/prompt use |
| 4 | Secret stays in main | PASS — key lives only in `key-store.ts`, passed to adapters; renderer receives `{id,displayName,enabled}` + counts only; scan of `src/renderer` finds no secret |
| 5 | Path confinement | PASS — the only renderer-derived URL-path value (Gemini `model`) is gated by `isModelAllowed` + `encodeURIComponent` + `assertAllowlisted` (`gemini.ts:17-22,65-66`) |
| 6 | Navigation + CSP | PASS — `setWindowOpenHandler`/`will-navigate` intact; prod `connect-src 'self'`; no new host (NFR-11) |
| 7 | No SSRF | PASS — `assertAllowlisted` against constant `ALLOWED_ORIGINS` on both `translate` and `listModels`; endpoints are compile-time constants |
| 8 | No dynamic exec / v-html | PASS — scan finds no `eval`/`new Function`/`v-html`/`innerHTML`; API data parsed via `JSON.parse` + guards, rendered via `{{ }}` |

### Model trust-path (the requested focus) — verified

`renderer form.model` → `TranslateRequest.model` → IPC guard shape check
(`ipc/translate.ts:22-23`) → **service membership gate** `isModelAllowed(req.provider,
req.model)` **before** any adapter call (`services/translate.ts:26-28`) → adapter uses
`call.model`, and Gemini additionally `encodeURIComponent`s it + re-asserts the origin
(`gemini.ts:17-22,65-66`). `isModelAllowed` (`key-store.ts:221-225`) accepts only the
provider's enabled synced set, or the hardcoded `DEFAULT_MODELS` fallback when unsynced —
an arbitrary/`../`-bearing string is always rejected (`INVALID_INPUT`). `setDefaultModel`
is independently gated to the enabled set (`services/settings.ts:70-74`). No path lets an
unvalidated model reach a URL or prompt. AC-038 satisfied.

### Unverified provider assumptions — correctly isolated

Claude/OpenAI list-models are grounded-on-docs but not live-verified. Both are isolated in
clearly labeled top-of-file constants: `openai.ts:6-15` carries an explicit
"UNVERIFIED IN THIS ENVIRONMENT" note; `claude.ts:6-13` documents the grounded shape. A
wrong endpoint/field is a one-line edit, not a hidden bug. Nothing silently invented. Good.

### Key-never-to-renderer — verified

`getMetadata` (`key-store.ts:232-249`) emits only counts/labels/model-metadata; the store
(`settings.store.ts:8-10`) holds metadata only; `SettingsData`/`ModelMetadata`/`KeyMetadata`
(`shared/ipc.ts`) carry no key field. `onAddKey` clears the draft after a successful add
(`SettingsView.vue:20`). No key in any IPC payload, renderer state, or log. AC-040.

## Correctness — business rules spot-checked

- **Rotation reuse (DJ5)** — `rotateOverKeys` (`rotation.ts`) shared by translate and
  `syncModels`; 401/403 → permanent removal, 429/5xx → keep+advance; zero keys →
  `MISSING_API_KEY` with no network (AC-032). Correct.
- **Membership before use (AC-038)** — see trust-path above. Correct.
- **Per-provider filter (DJ3)** — Gemini `generateContent`, OpenAI `gpt-` prefix, Claude
  all-returned; displayName→id fallback each (`gemini.ts:49-60`, `openai.ts:33-42`,
  `claude.ts:33-45`). Correct.
- **Back-compat (AC-043/NFR-14)** — `readConfig` (`key-store.ts:98-121`) discards legacy
  `{apiKey}`, defaults missing model/default fields safely; defensive per-field parsing.
  Correct.
- **Fallback when unsynced (DJ6)** — `defaultModelFor` (`settings.store.ts:44-50`) and
  `modelOptions` (`TranslateView.vue:42-47`) both fall back to `DEFAULT_MODELS[provider]`,
  matching `isModelAllowed`. Consistent across the boundary. Correct.
- **TranslateRequest provider+model (DJ7)** — service uses `req.provider`, not the
  persisted active provider (`services/translate.ts:48-49`). Correct.
- **Error envelope** — every failure returns `{ ok:false, error:{ code, message } }` with a
  generic message; `MODEL_SYNC_FAILED`/`CONFIG_WRITE_FAILED` never leak stack/path/secret
  (`services/settings.ts`). Renderer switches on `code` via `ERROR_TEXT` (`copy.ts:63-72`),
  never the message string. Correct.

## Layering & conventions

- Renderer: no `fetch`/`ipcRenderer`/Node — only `window.api` via `lib/api.ts`; logic in
  store/composable, views presentational; no hardcoded hex; no `any`. PASS.
- Main: IPC handlers validate + delegate; services (`translate/settings/rotation`) free of
  Electron/IPC types; only adapters touch network/fs. PASS.
- Shared types in `src/shared/`; channel names centralized in `ipc.ts` (no literals). PASS.
- Git: 24/24 Conventional Commits, no `Co-Authored-By`/AI-attribution trailer. PASS.

## Findings

| Severity | File:line | Issue | Suggested fix |
|---|---|---|---|
| minor | tasks/model-selection-sync/{requirements,plan,test-checklist}.md | These three task artifacts are **untracked** (only `break-task.md` is committed). Present on disk (gate satisfied) but would be missing from the PR. | `git add` the three artifacts in a `docs(task):` commit before `/pr`, matching how the MVP artifacts were committed. |
| minor | src/renderer/index.html:6, src/renderer/src/App.vue:12 | **Uncommitted** working-tree rename "v9n8Lingo" → "v9n8 Lingo" (plus edits to `tasks/product-requirements/requirements.md`) is dangling and unrelated to Epic J+L. It also disagrees with `main/index.ts:43` (`title: 'v9n8Lingo'`). | Exclude from this PR (stash) or land as a separate `chore` commit with the `main/index.ts` title made consistent — don't let it ride in unnoticed. |
| note | src/main/adapters/providers/openai.ts:6-15 | OpenAI list-models path/auth/fields are documented-but-unverified (no live key here). Already correctly isolated in labeled constants — no action needed now. | Carry the MANUAL AC-042 step to release: confirm against a live OpenAI key; a mismatch is a one-line constant edit. |

No block or major findings.

## Hard-gate check

1. Artifacts present (req/plan/break/test) — YES (on disk).
2. Zero block, zero major — YES.
3. Verification green (typecheck / lint / test / build) — YES, run this turn.
4. AC-031…AC-045 coverage — 100% at code level (10 PASS, 5 runtime-`MANUAL` with code present).

**GATE SATISFIED → ready for `/pr`.**

Before opening the PR, address the two `minor` hygiene items (commit the task artifacts;
resolve the dangling branding rename) so the PR contents are exactly the Epic J+L delta.
The 5 MANUAL ACs (live Gemini/Claude/OpenAI sync + translation quality + VN visual render)
are inherent to a headless, keyless environment — attach their repro steps
(`test-checklist.md §5`) to the PR as pre-release checks.
