# Test Checklist — grammar-check (Epic I)

> QA gate against frozen AC-046…AC-058. Branch `feature/grammar-check`.
> Verdict legend: **PASS** (verified this turn) / **FAIL** / **MANUAL-BLOCKED** (needs a live provider key via `pnpm dev` — cannot be verified in this environment).

## Verification loop (this turn)

| Command | Result |
|---------|--------|
| `pnpm typecheck` (tsc node + vue-tsc web) | **0 errors** |
| `pnpm lint` (eslint . --ext .ts,.vue) | **0 errors** |
| `pnpm test` (vitest run) | **83 passed / 12 files** |
| `pnpm build` (electron-vite) | **OK** (main 33.99 kB, preload 1.70 kB, renderer bundle built) |

All four green. Every side touched (shared / main / preload / renderer) is covered.

## Per-AC verdicts

| AC | Verdict | Evidence |
|----|---------|----------|
| **AC-046** input check → result | **MANUAL-BLOCKED** | Full path wired: `TranslateView.onCheckInput` builds `{panel:'input',context,tone,provider,model}` → `api.checkGrammar` → preload `IPC.grammarCheck` → `isGrammarRequest` → `runGrammarCheck`. Prompt embeds context+tone and asks provider to self-detect language (DI-4). Logic covered by `grammar.test.ts` "AC-046: uses key[0] first and returns correctedText + issues" (fake adapter). End-to-end with a real provider reply needs a live key. |
| **AC-047** output check, independent | **MANUAL-BLOCKED** | Two separate `useGrammarCheck()` instances (`inputGrammar`/`outputGrammar`); input writes back to `form.text`, output to `result.value` — statically independent. Live-provider round-trip on the output box needs a key. |
| **AC-048** Apply all → correctedText | **PASS** | Unit: `use-grammar-check.test.ts` "applyAll returns the whole-box corrected text" + null-before-result. View: `onApplyAllInput`/`onApplyAllOutput` write `correctedText` back to the correct box. |
| **AC-049** accept one → only that segment | **PASS** | Unit: `applyOne` replaces first occurrence (indexOf+slice), leaves duplicate segment untouched, `$`-safe, no-op when absent. |
| **AC-050** short explanation + fallback | **MANUAL-BLOCKED** | Fallback logic PASS in units: `parseGrammarReply` keeps a minimal issue when explanation/type absent; `GrammarResult.vue` renders explanation/type with `v-if`. Whether a real provider returns useful explanations (DI-6 best-effort) needs a live key. |
| **AC-051** empty/oversize → INVALID_INPUT, no provider call | **PASS** | Unit: `grammar.test.ts` ipc guard rejects `''` and `'x'.repeat(5001)`; service returns `MISSING_API_KEY` with `keysUsed` length 0 (adapter not called). Handler maps guard failure to `INVALID_INPUT`. |
| **AC-052** forged/`../` model → INVALID_INPUT | **PASS** | Unit: `runGrammarCheck({...,model:'../evil'})` with store disallowing → `INVALID_INPUT`, `keysUsed` length 0 (gate before any adapter/URL/prompt). IPC guard also rejects non-string/empty model + unknown provider. |
| **AC-053** key rotation (401/403/quota remove; 429/5xx keep; exhaust) | **PASS** (fake) / **MANUAL-BLOCKED** (real key) | Unit: permanent 401 → remove key[0], succeed on key[1]; temporary 429/503 → keep keys, `PROVIDER_UNAVAILABLE`; drain permanently → `ALL_KEYS_EXHAUSTED`. Reuses D4 `rotateOverKeys`. Real-key half must be exercised via `pnpm dev`. |
| **AC-054** no secret in IPC/renderer/log | **PASS** | `grep api[_-]?key src/renderer` → only VN error copy text, no secret. Key lives only in `key-store`, passed to adapters as an HTTP header (`x-goog-api-key`, `Bearer`), never in URL/body/`GrammarRequest`/`GrammarResult`. Built renderer bundle scan finds no key material. |
| **AC-055** SSRF — allowlisted host only | **PASS** | `assertAllowlisted` called in `checkGrammar` of gemini/openai/claude before every fetch; no new host added; CSP `connect-src 'self'` unchanged in `main/index.ts`; renderer never fetches. |
| **AC-056** provider error → stable code, generic msg | **PASS** | `parseGrammarReply` throws on missing `correctedText`/non-array `issues`/non-JSON; adapter maps to `ProviderError`; service maps non-rotation error → `GRAMMAR_CHECK_FAILED` (generic message, no stack/path/secret). `ERROR_TEXT.GRAMMAR_CHECK_FAILED` present. Units in `prompt.test.ts` + `grammar.test.ts`. |
| **AC-057** no v-html/innerHTML | **PASS** | `GrammarResult.vue` renders all provider text via `{{ }}` interpolation; grep for `v-html`/`innerHTML` across renderer → none. |
| **AC-058** VN copy centralized, no hex, useTheme | **PASS** | `COPY.grammar` block in `copy.ts` (button labels, heading, apply labels, empty-state); no hardcoded hex in grammar files; Tailwind tokens (`bg-primary`, `text-muted`, `border-border`) + existing `useTheme()` intact. |

## Security invariant spot-check (8)

1. Context isolation/sandbox — `main/index.ts` unchanged: `contextIsolation:true`, `sandbox:true`, `nodeIntegration:false`. **OK**
2. Preload allowlist — one new named method `checkGrammar`; no raw `ipcRenderer`, no generic invoke. **OK**
3. Validate IPC args — `isGrammarRequest` (type/shape/length/union/provider); model membership re-checked in service. **OK**
4. Secret in main — key header-only, never crosses IPC or lands in bundle. **OK**
5. Path confinement — N/A (no renderer-supplied fs path in this flow). **OK**
6. Navigation + CSP — unchanged; `connect-src 'self'`, `will-navigate`/`setWindowOpenHandler` guards intact. **OK**
7. No SSRF — `assertAllowlisted` on every grammar fetch; no new host. **OK**
8. No dynamic exec — `parseGrammarReply` uses `JSON.parse` only; component renders text, no `v-html`. **OK**

## v9n8Lingo layering / hygiene

- Renderer: no `ipcRenderer`/`fetch`/`require` (only a comment mention in `api.ts`). **OK**
- Main services (`grammar.ts`) hold no Electron/IPC types; only adapters touch network. **OK**
- No hardcoded hex in changed UI. **OK**
- `git log master..HEAD --grep=Co-Authored-By` → empty. **OK**
- `config.json` gitignored (`.gitignore:7`), not committed. **OK**

## Manual verification required (do before merge, needs a live provider key)

Run `pnpm dev`, add a real key in Settings, then on TranslateView:
1. **AC-046** — type text in the input box, pick context/tone, click "Kiểm tra ngữ pháp" (input); confirm an issues list renders with corrected text.
2. **AC-047** — translate, then click the output-box grammar button; confirm it runs independently of the input panel and of Translate.
3. **AC-050** — confirm each issue shows a short explanation when the provider supplies one; force/observe a reply without explanation and confirm the UI still lists the issue (minimal fallback).
4. **AC-053 (real key)** — with a genuinely dead key at slot 0 and a valid key at slot 1, confirm the dead key is removed and the request succeeds on the next key.

Also confirm no API key appears in DevTools (window.api payloads / Vue state / console) during the run (AC-054 runtime check).

## Gate summary

- Every AC-046…AC-058 has a verdict.
- Verification green on all four commands.
- **No FAIL.** 4 items are MANUAL-BLOCKED (require a live provider key, exactly the set the requirements/plan pre-declared as MANUAL: AC-046, AC-047, AC-050, real-key half of AC-053). All backing logic for those is unit-covered and passing.
