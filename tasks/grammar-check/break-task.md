# Break-task — grammar-check (Epic I)

Source: `plan.md` (8 ordered tasks). Status legend: `pending` / `in_progress` / `done`.

## Tasks

1. **shared: grammar IPC contract** — `done`
   - channel `grammar:check`, `GrammarRequest`/`GrammarIssue`/`GrammarResult`, `GRAMMAR_CHECK_FAILED`, `Api.checkGrammar`. AC-046, AC-056.
   - `src/shared/ipc.ts`. Committed with tasks 5 & 8 (see grouping note).
2. **main/adapters: grammar prompt + parser + `checkGrammar` per provider** — `done`
   - `buildGrammarPrompt`/`parseGrammarReply` in `prompt.ts`; `GrammarCall` + interface method in `types.ts`; implement gemini/openai/claude (D1). AC-046, AC-050, AC-055, AC-056.
   - `types.ts`, `prompt.ts`(+tests), `gemini.ts`, `openai.ts`, `claude.ts`, `index.ts`; updated `translate.test.ts` fakes for the new interface method.
3. **main/services: `grammar.ts`** — `done`
   - model gate + `rotateOverKeys` + outcome→code mapping; unit tests. AC-051, AC-052, AC-053, AC-056.
   - `src/main/services/grammar.ts` (+ `grammar.test.ts`, 7 tests). Reuses `KeyStorePort` + `rotateOverKeys`.
4. **main/ipc: `grammar.ts` guard + register** — `done`
   - `isGrammarRequest`, handler, wire into `ipc/index.ts`; unit tests. AC-051, AC-052, AC-054.
   - `src/main/ipc/grammar.ts` (+ `grammar.test.ts`, 7 tests), registered in `ipc/index.ts`.
5. **preload + renderer/lib/api: expose `checkGrammar`** — `done`
   - allowlisted preload method + bridge wrapper. AC-046, AC-054.
   - `src/preload/index.ts`, `src/renderer/src/lib/api.ts`. Committed in C1 (grouping note).
6. **renderer: `use-grammar-check` composable** — `done`
   - `check`/`applyAll`/`applyOne`/segment-found helper; unit tests. AC-048, AC-049.
   - `src/renderer/src/composables/use-grammar-check.ts` (+ test, 7 tests). Pure apply ops (indexOf/slice, first-occurrence, `$`-safe).
7. **renderer: `GrammarResult.vue` + two buttons on TranslateView** — `done`
   - independent input/output panels, reuse selectors, no `v-html`, Tailwind/`useTheme`. AC-046, AC-047, AC-050, AC-057.
   - `src/renderer/src/components/GrammarResult.vue` (text-only, no v-html — AC-057), `TranslateView.vue` (two independent `useGrammarCheck` instances, reuses existing provider/model/context/tone — DI-5, apply writes back to the correct box).
8. **renderer: `copy.ts` VN copy + `GRAMMAR_CHECK_FAILED` mapping** — `done`
   - centralized strings, no hardcoded hex. AC-056, AC-058.
   - `src/renderer/src/lib/copy.ts` (`COPY.grammar` + `ERROR_TEXT.GRAMMAR_CHECK_FAILED`). Committed in C1.

## Commit grouping note

Tasks 1, 5, 8 were committed together as C1. Rationale (forced by the HARD-GATE
"each commit typechecks clean"): adding `GRAMMAR_CHECK_FAILED` to `ErrorCode`
makes `ERROR_TEXT: Record<ErrorCode,string>` non-exhaustive (breaks `copy.ts`,
web typecheck), and adding `checkGrammar` to the `Api` interface breaks
`preload/index.ts` (`const api: Api`, node typecheck). A shared-contract change
"touches both sides" (verification-loop.md) so its minimal both-side companions
must land in the same green commit.

## Verification log

- **C1 (tasks 1,5,8)**: `pnpm typecheck` 0 err, `pnpm lint` 0 err, `pnpm test` 56 passed, `pnpm build` OK.

## Notes / tech debt

- R1 (D1): `checkGrammar` is a third copy of per-adapter fetch/auth/classify. Tech-debt: extract a shared provider `generateText(prompt, model, apiKey)` primitive and refactor `translate`/`checkGrammar`/`listModels` onto it — standalone `refactor/` PR, not this feature.
- R2 (D2): per-error apply replaces the FIRST occurrence of `segment`; disable that issue's Apply when the segment is not found.
- R4: Claude/OpenAI grammar paths UNVERIFIED without a live key (same caveat as existing adapters) — reconfirm in MANUAL AC-046/047/050.
