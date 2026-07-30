# Code Review — grammar-check (Epic I)

> Final gate before PR. Branch `feature/grammar-check` reviewed against `master`
> (`git diff master...feature/grammar-check`), frozen `requirements.md`
> (AC-046…AC-058), `plan.md` (D1/D2), and the project rules.

## Verdict: **APPROVED**

All four HARD-GATE conditions met:
1. Artifacts present — requirements / plan / break-task / test-checklist all on disk.
2. Zero block findings, zero major findings.
3. Verification green this turn (see below).
4. AC-ID coverage 100% (AC-046…AC-058).

## Verification (run this turn)

| Command | Result |
|---------|--------|
| `pnpm typecheck` (tsc node + vue-tsc web) | 0 errors |
| `pnpm lint` (eslint . --ext .ts,.vue) | 0 errors |
| `pnpm test` (vitest) | 83 passed / 12 files |
| `pnpm build` (electron-vite) | OK (main 33.99 kB, preload 1.70 kB, renderer built) |

## Scope check — every changed file maps to a plan task

| File | Plan task | Verdict |
|------|-----------|---------|
| `src/shared/ipc.ts` | T1 contract | in scope |
| `src/main/adapters/providers/types.ts`, `prompt.ts`, `index.ts`, `gemini.ts`, `openai.ts`, `claude.ts` | T2 adapters | in scope |
| `src/main/adapters/providers/prompt.test.ts`, `services/translate.test.ts` | T2 (fake interface method) | in scope |
| `src/main/services/grammar.ts` (+ test) | T3 service | in scope |
| `src/main/ipc/grammar.ts` (+ test), `ipc/index.ts` | T4 handler | in scope |
| `src/preload/index.ts`, `src/renderer/src/lib/api.ts` | T5 bridge | in scope |
| `src/renderer/src/composables/use-grammar-check.ts` (+ test) | T6 composable | in scope |
| `src/renderer/src/components/GrammarResult.vue`, `views/TranslateView.vue` | T7 UI | in scope |
| `src/renderer/src/lib/copy.ts` | T8 copy | in scope |
| `tasks/grammar-check/break-task.md` | task artifact | in scope |

No scope creep. `translate` left untouched per D1.

## Security invariants (8) — all hold

1. **Context isolation/sandbox** — `main/index.ts` window options untouched; no diff.
2. **Preload allowlist** — one new named method `checkGrammar: (req) => ipcRenderer.invoke(IPC.grammarCheck, req)`; no raw `ipcRenderer`, no generic invoke exposed.
3. **IPC arg validation** — `isGrammarRequest` (`src/main/ipc/grammar.ts:8`) checks type/shape/length (≤ `MAX_TRANSLATE_TEXT`)/panel union/context/tone/provider/non-empty model; handler returns `INVALID_INPUT` on failure before delegating. Model membership re-checked in the service via `isModelAllowed` (`src/main/services/grammar.ts:19`) before any adapter/URL/prompt work (AC-052).
4. **Secret in main** — key read only in `key-store`, passed to adapters as an HTTP header (`x-goog-api-key` / `authorization: Bearer` / `x-api-key`); never in `GrammarRequest`/`GrammarResult`/renderer state/logs. grep of grammar renderer + shared finds no key material.
5. **Path confinement** — N/A (no renderer-supplied fs path in this flow).
6. **Navigation + CSP** — unchanged; `connect-src 'self'` intact; renderer never fetches a provider.
7. **No SSRF** — `assertAllowlisted(endpoint)` called in every `checkGrammar` (gemini/openai/claude) before `fetch`; no new host; gemini keeps the key in a header, not the URL.
8. **No dynamic exec / no v-html** — `parseGrammarReply` uses `JSON.parse` only (`prompt.ts`); `GrammarResult.vue` renders all provider text via `{{ }}` interpolation, no `v-html`/`innerHTML`.

## Layering & contract

- Main: IPC handler validates + delegates; `grammar.ts` service holds the rules and imports no Electron/IPC types (unit-tested with a fake provider + store); only adapters `fetch`. Error mapping returns the `{ ok:false, error:{ code, message } }` envelope with generic messages and a stable new `GRAMMAR_CHECK_FAILED` code — no stack/path/secret crosses IPC (AC-056).
- Renderer: logic lives in `use-grammar-check` (pure `indexOf`/`slice` apply ops, `$`-safe); `GrammarResult.vue` is presentational (props + emits). No `fetch`/`ipcRenderer`/Node in the renderer; calls go through `window.api` via the `api` bridge. Copy centralized in `copy.ts`; Tailwind tokens + `useTheme()`, no hardcoded hex. Renderer switches on `error.code` via `ERROR_TEXT`, not message strings.
- Shared: contract types live in `src/shared/ipc.ts`; channel name centralized in `IPC`.

## AC-ID coverage (100%)

| AC | Supported by | Verdict |
|----|--------------|---------|
| AC-046 | wired input path + `grammar.test.ts` key[0]/correctedText | covered (live = MANUAL) |
| AC-047 | two independent `useGrammarCheck()` instances; input→`form.text`, output→`result.value` | covered (live = MANUAL) |
| AC-048 | `applyAll()` + view write-back; unit | covered |
| AC-049 | `applyOne()` first-occurrence; unit | covered |
| AC-050 | `parseGrammarReply` keeps minimal issue; `GrammarResult.vue` `v-if` explanation/type | covered (live = MANUAL) |
| AC-051 | guard rejects empty/oversize; service returns before adapter; unit | covered |
| AC-052 | `isModelAllowed` gate before adapter (`keysUsed` length 0); unit | covered |
| AC-053 | rotation permanent-remove / temporary-keep / exhaust; unit (real key = MANUAL) | covered |
| AC-054 | no key in IPC/renderer/log; grep + header-only | covered |
| AC-055 | `assertAllowlisted` on every grammar fetch | covered |
| AC-056 | parser throws → `GRAMMAR_CHECK_FAILED` generic; unit | covered |
| AC-057 | no `v-html`/`innerHTML`; text interpolation | covered |
| AC-058 | `COPY.grammar` + `ERROR_TEXT.GRAMMAR_CHECK_FAILED`; Tailwind tokens | covered |

The 4 MANUAL-BLOCKED items (AC-046, AC-047, AC-050, real-key half of AC-053) are exactly the set requirements/plan pre-declared as MANUAL; all backing logic is unit-covered. QA must exercise them with a live key via `pnpm dev` before merge (as noted in `test-checklist.md`).

## Git hygiene

- 7 commits, Conventional Commits, imperative, scoped.
- No `Co-Authored-By` / AI-attribution trailer (the `claude` grep hit is the provider name in a body line, not attribution).
- No secret/config file tracked (`config.json`/`.env` absent from `git ls-files`).

## Non-blocking observations (no action required to merge)

- **D1 tech debt (acknowledged):** `checkGrammar` is a third copy of the per-adapter fetch/auth/classify boilerplate. Already logged as R1 — extract a shared `generateText(prompt, model, apiKey)` primitive in a standalone `refactor/` PR. Correct call to keep it out of this feature.
- **D2 limitation (acknowledged):** per-error apply targets the first occurrence of `segment`; the UI disables the Apply button when the segment is no longer present (`hasSegment`), which is the agreed mitigation. Whole-box Apply-all is unaffected.
- `GrammarRequest.panel` is validated but main does not branch on it — it is part of the frozen FR-I7 request shape and validated as a closed union, so this is intentional, not dead input.

## Handoff

APPROVED → user can run `/pr` to draft the PR. Include the MANUAL AC walkthrough (AC-046/047/050 + real-key AC-053) and the security-invariant note in the PR verification section per `pull-request.md`.
