# Plan — grammar-check (Epic I)

> Status: **APPROVED** by user. Design against frozen `requirements.md` (AC-046…AC-058, immutable).
> TL decisions locked: **D1 = Option A** (add `checkGrammar()` per adapter, do NOT refactor `translate`; log tech-debt "extract shared provider `generateText` primitive"). **D2 = Option A** (keep the frozen offset-free `GrammarIssue` shape; per-error apply = replace first occurrence of `segment`, disable Apply when the segment is no longer present).

## Goal

Add a "Kiểm tra ngữ pháp" (grammar-check) capability to TranslateView for **both** the input and output boxes, **independent** of the Translate flow. Grammar is a thin sibling of the translate flow: it reuses the `Result<T>` envelope, D4 key rotation (`rotateOverKeys`), the `isModelAllowed` trust gate, `ALLOWED_ORIGINS`/`assertAllowlisted`, the `connect-src 'self'` CSP, the provider registry, and the existing TranslateView provider/model selectors. No new infrastructure (no `.lingo`, no OCR/audio, no DB, no BE), no new outbound host. All 8 Electron invariants preserved by mirroring the translate path.

## Scaffold reuse (verified — re-verify line numbers before editing)

- IPC contract + `ErrorCode` + `Result<T>` + `MAX_TRANSLATE_TEXT`(=5000): `src/shared/ipc.ts:7-38`.
- Provider/context/tone constants + guards `isProvider`/`isContextId`/`isToneId`: `src/shared/providers.ts`.
- D4 rotation `rotateOverKeys` (permanent→remove, temporary→keep, missing/exhausted/unavailable): `src/main/services/rotation.ts:21-46`.
- Translate service pattern (model gate → rotation → outcome mapping): `src/main/services/translate.ts:18-50`.
- Translate IPC guard pattern `isTranslateRequest`: `src/main/ipc/translate.ts:8-34`; registration `src/main/ipc/index.ts`.
- Provider interface + `ProviderError`/`classifyHttpStatus` + `TranslateCall`: `src/main/adapters/providers/types.ts`.
- Prompt builder + strict JSON parser (no eval, invariant 8): `src/main/adapters/providers/prompt.ts`.
- Adapters (auth header, model-in-URL encode, error classify): `gemini.ts:17-99`, `openai.ts:44-82`, `claude.ts`.
- SSRF allowlist `ALLOWED_ORIGINS`/`assertAllowlisted`: `src/main/adapters/providers/origins.ts:7-24`.
- `isModelAllowed` trust gate + `key-store` (only place a key exists; header-only, never over IPC): `src/main/config/key-store.ts:72,138,221-225`.
- Preload allowlist surface: `src/preload/index.ts:8-19`.
- Renderer bridge wrappers: `src/renderer/src/lib/api.ts:6-17`.
- TranslateView selectors + form: `src/renderer/src/views/TranslateView.vue`.
- Settings store helpers (`enabledModelsFor`, `defaultModelFor`, `hasKey`): `src/renderer/src/stores/settings.store.ts`.
- Centralized VN copy + `ERROR_TEXT` (code→VN): `src/renderer/src/lib/copy.ts`.
- CSP `connect-src 'self'` + navigation lockdown + `contextIsolation`/`sandbox`/`nodeIntegration`: `src/main/index.ts:26-80` — **no edit** (provider fetch stays in main; NFR-I3/AC-055 already satisfied).

## Affected files (by process)

### shared
- **`src/shared/ipc.ts`** (edit): add channel `grammarCheck: 'grammar:check'`; add `'GRAMMAR_CHECK_FAILED'` to `ErrorCode`; add `GrammarRequest`, `GrammarIssue`, `GrammarResult`; add `checkGrammar` to `Api`. Reuse `MAX_TRANSLATE_TEXT` (no new constant).

### main
- **`src/main/adapters/providers/types.ts`** (edit): add `GrammarCall { text; context; tone; model }`; add `checkGrammar(call: GrammarCall, apiKey: string): Promise<GrammarResult>` to `TranslationProvider`. (`GrammarResult` imported from `@shared/ipc`.)
- **`src/main/adapters/providers/prompt.ts`** (edit): add `buildGrammarPrompt(call: GrammarCall)` (embeds context+tone; asks the provider to detect the text's own language — DI-4, no hardcoded language list — and reply with STRICT JSON only) + `parseGrammarReply(raw): GrammarResult` (`JSON.parse` on fence-stripped text; require `correctedText: string` and `issues: []`; per issue require `segment`+`suggestion` strings, `explanation`/`type` optional; throw on malformed → adapter maps to `ProviderError`).
- **`src/main/adapters/providers/gemini.ts` / `openai.ts` / `claude.ts`** (edit): implement `checkGrammar` mirroring `translate` — `assertAllowlisted`, provider-specific auth header (key in header, never URL/body — invariant 4), `buildGrammarPrompt`, `classify*` on non-ok, `parseGrammarReply(firstText(...))`. D1: standalone third method, translate untouched.
- **`src/main/services/grammar.ts`** (new): `runGrammarCheck(req, provider, store)` — `store.isModelAllowed` gate first (AC-052) → `rotateOverKeys(req.provider, store, key => provider.checkGrammar(call, key))` → map outcomes: `success`→`{ok:true,data}`; `missing`→`MISSING_API_KEY`; `exhausted`→`ALL_KEYS_EXHAUSTED`; `unavailable`→`PROVIDER_UNAVAILABLE`; `error`→`GRAMMAR_CHECK_FAILED`. Also export `checkGrammar(req)` bound to `providerRegistry[req.provider]` + `keyStore`. Free of Electron/IPC types (unit-testable). Reuses `KeyStorePort` from translate service or a local equivalent.
- **`src/main/ipc/grammar.ts`** (new): `isGrammarRequest(x): x is GrammarRequest` guard (object; `text` non-empty & ≤ `MAX_TRANSLATE_TEXT`; `panel` ∈ {'input','output'}; `isContextId`/`isToneId`/`isProvider`; `model` non-empty string — membership re-checked in service). `registerGrammarIpc()` → `ipcMain.handle(IPC.grammarCheck, ...)`; malformed → `INVALID_INPUT`, else delegate to service.
- **`src/main/ipc/index.ts`** (edit): call `registerGrammarIpc()`.

### preload
- **`src/preload/index.ts`** (edit): add `checkGrammar: (req) => ipcRenderer.invoke(IPC.grammarCheck, req)` — one named allowlisted method; no raw `ipcRenderer`, no generic invoke (invariant 2).

### renderer
- **`src/renderer/src/lib/api.ts`** (edit): add `checkGrammar: (req: GrammarRequest) => window.api.checkGrammar(req)`.
- **`src/renderer/src/composables/use-grammar-check.ts`** (new): `useGrammarCheck()` returns `{ result, issues, error, loading, check(req), applyAll(), applyOne(issue), reset() }`. Instantiated **twice** in the view (one per panel) → independent input/output state (DI-3, AC-047). Owns the apply logic as pure string ops: `applyAll()` returns `correctedText`; `applyOne(issue)` returns box text with the **first occurrence** of `issue.segment` replaced by `issue.suggestion`; exposes a helper so the view can disable a per-error Apply when `segment` is not found (D2).
- **`src/renderer/src/components/GrammarResult.vue`** (new): presentational — renders the issues list (segment, suggestion, short explanation when present — DI-6 fallback), "Áp dụng tất cả" + per-error accept buttons, empty-state. Emits `apply-all` / `apply-one`. No `v-html`/`innerHTML` (AC-057, invariant 8). Tailwind tokens + `useTheme()`, no hardcoded hex.
- **`src/renderer/src/views/TranslateView.vue`** (edit): add a "Kiểm tra ngữ pháp" button for the **input** box and one for the **output** box; each drives its own `useGrammarCheck()` instance and renders a `GrammarResult`. Reuse the existing provider/model/context/tone form values (DI-5, FR-I5) — no new selector. Apply-all/apply-one write back into the correct box (`form.text` for input; the output result value for output).
- **`src/renderer/src/lib/copy.ts`** (edit): add `COPY.grammar` (VN button labels for input/output, section heading, "Áp dụng tất cả", per-error accept label, explanation/type labels, empty-state) + add `GRAMMAR_CHECK_FAILED` to `ERROR_TEXT`. No hardcoded strings/hex.

## IPC contract (concrete)

```ts
// src/shared/ipc.ts
export const IPC = { /* …existing… */ grammarCheck: 'grammar:check' } as const

export type ErrorCode =
  | 'INVALID_INPUT'
  | 'MISSING_API_KEY'
  | 'TRANSLATE_FAILED'
  | 'CONFIG_WRITE_FAILED'
  | 'INVALID_PROVIDER'
  | 'ALL_KEYS_EXHAUSTED'
  | 'PROVIDER_UNAVAILABLE'
  | 'MODEL_SYNC_FAILED'
  | 'GRAMMAR_CHECK_FAILED' // grammar provider network/4xx/5xx/malformed-body (AC-056)

export interface GrammarRequest {
  text: string
  panel: 'input' | 'output' // validated union; routing metadata, main does not branch on it
  context: ContextId
  tone: ToneId
  provider: Provider        // main uses this (like TranslateRequest), not persisted active
  model: string             // re-validated in service via isModelAllowed before use (AC-052)
}

export interface GrammarIssue {
  segment: string           // the erroneous span (verbatim from the box text)
  suggestion: string        // proposed replacement
  explanation?: string      // DI-6 best-effort; omitted when the provider gives none
  type?: string             // error category, best-effort
}

export interface GrammarResult {
  correctedText: string     // whole-box corrected version (Apply all → AC-048)
  issues: GrammarIssue[]
}

export interface Api {
  // …existing…
  checkGrammar(req: GrammarRequest): Promise<Result<GrammarResult>>
}
```

- **Channel:** `grammar:check`.
- **Preload method:** `window.api.checkGrammar(req)`.
- **New stable error code:** `GRAMMAR_CHECK_FAILED` (generic message; no stack/path/secret — AC-056). Reuse `INVALID_INPUT`, `MISSING_API_KEY`, `ALL_KEYS_EXHAUSTED`, `PROVIDER_UNAVAILABLE`.
- **Length bound:** reuse `MAX_TRANSLATE_TEXT` (5000) — no new constant.

## Security invariants (all 8 hold)

1. **Context isolation/sandbox** — `main/index.ts` window options untouched.
2. **Preload allowlist** — one new named method; no raw `ipcRenderer`, no generic invoke.
3. **Validate every IPC arg** — `isGrammarRequest` in main; `model` membership re-checked in the service (`isModelAllowed`) before it can reach a URL/prompt.
4. **Secret stays in main** — key read only in `key-store`, passed to adapter as a header; never in `GrammarRequest`/`GrammarResult`/renderer state/logs (AC-054).
5. **Path confinement** — N/A (no filesystem path from renderer in this flow).
6. **Navigation + CSP** — unchanged; `connect-src 'self'` kept (AC-055); renderer never fetches a provider.
7. **No SSRF** — outbound only via main adapters, gated by `assertAllowlisted`; no new host.
8. **No dynamic exec / no v-html** — `parseGrammarReply` uses `JSON.parse` only; `GrammarResult.vue` renders as text, never `v-html`/`innerHTML` (AC-057).

## Task breakdown (commit-sized, ordered)

1. **shared: grammar IPC contract** — channel, `GrammarRequest`/`GrammarIssue`/`GrammarResult`, `GRAMMAR_CHECK_FAILED`, `Api.checkGrammar`. → AC-046, AC-056.
2. **main/adapters: grammar prompt + parser + `checkGrammar` per provider** — `buildGrammarPrompt`/`parseGrammarReply` in `prompt.ts`; `GrammarCall` + interface method in `types.ts`; implement in gemini/openai/claude (D1: translate untouched). → AC-046, AC-050, AC-055, AC-056.
3. **main/services: `grammar.ts`** — model gate + `rotateOverKeys` + outcome→code mapping; unit tests with fake adapter + fake store. → AC-051, AC-052, AC-053, AC-056.
4. **main/ipc: `grammar.ts` guard + register** — `isGrammarRequest`, handler, wire into `ipc/index.ts`; unit tests for the guard (empty/over-limit/bad panel/bad provider/forged model). → AC-051, AC-052, AC-054.
5. **preload + renderer/lib/api: expose `checkGrammar`** — allowlisted preload method + bridge wrapper. → AC-046, AC-054.
6. **renderer: `use-grammar-check` composable** — `check`/`applyAll`/`applyOne`/segment-found helper; unit tests for apply-all and per-error first-occurrence replace + not-found disable. → AC-048, AC-049.
7. **renderer: `GrammarResult.vue` + two buttons on TranslateView** — independent input/output panels, reuse existing selectors, no `v-html`, Tailwind/`useTheme`. → AC-046, AC-047, AC-050, AC-057.
8. **renderer: `copy.ts` VN copy + `GRAMMAR_CHECK_FAILED` mapping** — centralized strings, no hardcoded hex, theme intact. → AC-056, AC-058.

## AC coverage

| AC | Task(s) | Test type |
|----|---------|-----------|
| AC-046 | 1,2,5,7 | MANUAL |
| AC-047 | 7 | MANUAL |
| AC-048 | 6 | unit |
| AC-049 | 6 | unit |
| AC-050 | 2,7 | MANUAL |
| AC-051 | 3,4 | unit |
| AC-052 | 3,4 | unit |
| AC-053 | 3 | unit (fake adapter) + MANUAL (real key) |
| AC-054 | 3,4,5 | unit / inspection |
| AC-055 | 2 | unit (reuses `assertAllowlisted`) |
| AC-056 | 1,2,3,8 | unit |
| AC-057 | 7 | unit / inspection |
| AC-058 | 8 | unit / inspection |

Every AC-046…AC-058 maps to ≥ 1 task.

## Risks / open questions

- **R1 (D1 tech debt):** `checkGrammar` is a third copy of the per-adapter fetch/auth/classify boilerplate. Log tech-debt: *extract a shared provider `generateText(prompt, model, apiKey)` primitive and refactor `translate`/`checkGrammar`/`listModels` onto it* — do as a standalone `refactor/` PR, not in this feature.
- **R2 (D2 limitation):** per-error apply replaces the **first occurrence** of `segment`; duplicate segments can mis-target. Mitigation: disable that issue's Apply when the segment is not found in the current box text; whole-box "Áp dụng tất cả" (AC-048) is unaffected.
- **R3 (DI-6 fallback):** `parseGrammarReply` accepts a missing `explanation`/`type` on an issue (still valid → UI shows minimal), but rejects a missing `correctedText` or non-array `issues` (→ `GRAMMAR_CHECK_FAILED`, AC-056).
- **R4 (verification):** Claude/OpenAI grammar paths are `UNVERIFIED` without a live key (same caveat as the existing adapters). Reconfirm during the MANUAL AC-046/AC-047/AC-050 run.

## Definition of Done

- Tasks 1–8 complete; `pnpm typecheck && pnpm lint && pnpm test` green; `pnpm build` green (bundle touched).
- Security-sensitive (new IPC/preload/networking) → manual invariant re-check via `pnpm dev` per `verification-loop.md`.
- All AC-046…AC-058 satisfied per the coverage table (MANUAL items exercised with a real key where required).
