# Test Checklist — Model selection & sync + UI tiếng Việt (Epic J + Epic L)

> QA verification of `tasks/model-selection-sync/requirements.md` (AC-031…AC-045, immutable)
> against branch `feature/multi-provider-translate` (11 commits, T1…T11).
> Run this turn — actual output recorded below, not the prior Dev claim.

## 1. Verification loop (actual, this turn)

| Command | Result |
|---|---|
| `pnpm typecheck` | **0 errors** (tsc node + vue-tsc web) |
| `pnpm lint` | **0 errors** (eslint `.ts,.vue`) |
| `pnpm test` | **56 passed** / 9 files, 0 failed |
| `pnpm build` | **succeeded** — main 27.92 kB, preload 1.55 kB, renderer bundles built |

Test files: `providers.test.ts` (3), `prompt.test.ts` (5), `origins.test.ts` (2),
`ipc/settings.test.ts` (9), `config/key-store.test.ts` (14), `services/rotation.test.ts` (6),
`adapters/providers/list-models.test.ts` (4), `ipc/translate.test.ts` (6), `services/translate.test.ts` (7).

Verification is GREEN for every side touched (shared / main / preload / renderer).

## 2. GUI functional pass

`pnpm dev` (Electron GUI) was **NOT launched** — this environment is headless (no display) and has
no real provider key. Visual/live AC are marked `MANUAL` with exact steps; no GUI result is fabricated.

## 3. AC verdicts (AC-031 … AC-045)

| AC | Verdict | Evidence |
|---|---|---|
| **AC-031** sync Gemini → `{id,displayName}` to renderer, key stays in main | **MANUAL** | Code verified: `gemini.ts:86-99` `listModels(apiKey)` runs in main, `toModelInfo` (`:49-60`) keeps `generateContent` models, strips `models/` prefix, `displayName`→id fallback; renderer gets metadata only via `getMetadata` (`key-store.ts:232-249`). Unit: `list-models.test.ts:22` (Gemini filter). **Live happy-path needs a real Gemini key** — see §5 steps. |
| **AC-032** sync with zero keys → `MISSING_API_KEY`, no network | **PASS** | `services/settings.ts:50-52` short-circuits before `rotateOverKeys`; `rotation.test.ts:17` "returns missing when there are no keys (no attempt made)"; `settings.test.ts:80` sync-models handler validation. |
| **AC-033** enable/disable persists; only enabled show in TranslateView | **PASS** | `key-store.test.ts:90` (setModels persists, new default enabled), `:98` (re-sync preserves flags); `settings.test.ts:87` (handler validates provider/modelId/boolean); store `enabledModelsFor` (`settings.store.ts:38`) + `TranslateView.vue:42-47` `modelOptions` filters enabled. |
| **AC-034** default model per provider persists + inits TranslateView | **PASS** | `key-store.test.ts:108` (setDefaultModel persists per provider, `getMetadata` exposes it); store `defaultModelFor` (`settings.store.ts:44-50`); `TranslateView.vue:29` inits `form.model = settings.defaultModelFor(provider)`. GUI init confirm optional (§5). |
| **AC-035** default context/tone init TranslateView | **PASS** | `key-store.test.ts:122` (setDefaults persists); `TranslateView.vue:27-28` `onMounted` sets `form.context/tone` from `settings.defaultContext/defaultTone` (replaces hardcoded `DEFAULT_CONTEXT/TONE` init). GUI reopen confirm optional (§5). |
| **AC-036** provider+model selectors; reload model list on provider change | **MANUAL** | Code verified: two `<select>`s (`TranslateView.vue:119-147`, label=`displayName`, value=`modelId`), init from defaults (`:24-30`), `watch(() => form.provider)` reloads model (`:33-38`). **Visual reload behavior needs GUI** — see §5. |
| **AC-037** request carries provider+model; main validates enabled; adapter uses chosen model | **MANUAL** | Logic PASS: `translate.ipc` shape guard (`ipc/translate.ts:19-24`, test `translate.test.ts:39`); service uses `req.provider` + `isModelAllowed` (`services/translate.ts:26-31,47-49`); adapters use `call.model` not a constant (`gemini.ts:65`, claude/openai bodies). **Translation quality per provider needs a live key** — see §5. |
| **AC-038** forged/`../` model → `INVALID_INPUT`, never in URL/prompt | **PASS** | `key-store.test.ts:129` "isModelAllowed rejects unknown/`../` and only accepts enabled set"; `translate.test.ts:55` "model outside allowed set → INVALID_INPUT before any adapter call"; Gemini `encodeURIComponent` + `assertAllowlisted` (`gemini.ts:17-22,65-66`). |
| **AC-039** SSRF — list-models only to `ALLOWED_ORIGINS`; renderer `connect-src 'self'` | **PASS** | `origins.test.ts:5,12` (accepts provider origins, rejects others); `assertAllowlisted` called in both `translate` and `listModels` (`gemini.ts:66,87`); origins are compile-time constants; `main/index.ts:30` prod `connect-src 'self'`; no new host added. |
| **AC-040** no API key in any IPC payload / renderer state / log | **PASS** | `key-store.test.ts:56,143` (serialized metadata never contains a key value); `getMetadata` emits counts/labels/model-metadata only (`key-store.ts:232-249`); grep `api[_-]?key` in `src/renderer` → only a VN error string (`copy.ts:65`), no secret; store holds metadata only (`settings.store.ts:8-10`). |
| **AC-041** list-models error → `MODEL_SYNC_FAILED`, generic message | **PASS** | `list-models.test.ts:55` (non-ok response throws ProviderError); `services/settings.ts:55-57` maps any non-success outcome to `MODEL_SYNC_FAILED` with generic message, no stack/path/secret. |
| **AC-042** all 3 providers via one `listModels` interface; Gemini verified, Claude/OpenAI live | **MANUAL** | Unit PASS: `list-models.test.ts:22,37,46` — Gemini `generateContent`, OpenAI `gpt-` prefix, Claude all-returned + `display_name`→id fallback. **Claude/OpenAI live happy-path needs real keys** — see §5. |
| **AC-043** back-compat config; unsynced provider → hardcoded fallback | **PASS** | `key-store.test.ts:74` (legacy `{apiKey}` discarded), `:83` (pre-Epic-J config loads with safe defaults), `readConfig` defensive parse (`key-store.ts:98-121`); `TranslateView.vue:42-47` falls back to `DEFAULT_MODELS[provider]` when unsynced. |
| **AC-044** single-source constants | **PASS** | `DEFAULT_MODELS` in `src/shared/providers.ts` is the one source (adapters + key-store + renderer import it); `providers.test.ts`; no per-adapter hardcoded MODEL constant remains. |
| **AC-045** UI tiếng Việt from one copy module; no stray literals; no hex | **MANUAL** | Static PASS: all copy in `src/renderer/src/lib/copy.ts` (Vietnamese `COPY` + `ERROR_TEXT`); views reference `COPY.*`/label helpers only; grep `#[0-9a-fA-F]{3,6}` in views + copy → none (Tailwind/`useTheme()`); `language-conventions.md:31` updated to UI default = tiếng Việt. **Visual render confirmation needs GUI** — see §5. |

**Counts: PASS = 10 · MANUAL = 5 · FAIL = 0.**
(PASS: 032,033,034,035,038,039,040,041,043,044 · MANUAL: 031,036,037,042,045)

## 4. Security spot-check — 8 Electron invariants (against the diff)

| # | Invariant | Result |
|---|---|---|
| 1 | Context isolation / sandbox / nodeIntegration | **PASS** — `main/index.ts:46-48` `contextIsolation:true, sandbox:true, nodeIntegration:false`, UNCHANGED by this CR. |
| 2 | Preload fixed named allowlist | **PASS** — `preload/index.ts:8-19` exposes one named method per op (+4 new); no raw `ipcRenderer`, no generic `invoke(channel,...)`. |
| 3 | Validate every IPC arg in main | **PASS** — translate guard checks type/length/context/tone/provider/model shape (`ipc/translate.ts:8-25`, oversized text rejected `translate.test.ts:28`); 4 settings handlers validate provider/modelId/boolean/context/tone (`ipc/settings.ts`); model **membership** re-checked in the service (`isModelAllowed`) before any URL/prompt use. Malformed/`../`/oversized payloads return `INVALID_INPUT`/`INVALID_PROVIDER`, not a crash or leaked path. |
| 4 | Secret stays in main | **PASS** — `listModels(apiKey)`/`translate(call,apiKey)` receive the key in main only (`key-store.ts` is the sole module holding key values); renderer receives `{id,displayName,enabled}` + counts only; grep found no secret in `src/renderer`; built renderer bundle carries no key. |
| 5 | Path confinement | **PASS** — no renderer fs path; the only renderer-derived value reaching a URL path is the Gemini `model`, gated by `isModelAllowed` + `encodeURIComponent` + `assertAllowlisted`. |
| 6 | Navigation + CSP | **PASS** — `setWindowOpenHandler` denies in-app open and shells external links; `will-navigate` blocks off-origin; strict CSP present, prod `connect-src 'self'` (`main/index.ts:14-64`), UNCHANGED. |
| 7 | No SSRF | **PASS** — all outbound (translate + list-models) asserted against constant `ALLOWED_ORIGINS`; the 3 hosts were already allowlisted; no new host. |
| 8 | No dynamic code exec / v-html | **PASS** — no `eval`/`new Function`/`v-html`/`innerHTML` in `src/renderer`; model list + reply parsed via `JSON.parse` + guards; `displayName`/text rendered via `{{ }}`. |

Config file `config.json` is **gitignored** (`.gitignore` — "the API key lives here … Never commit") and not tracked.

No security invariant left unverifiable. (Item 4's *live* egress-carries-no-key claim is corroborated
statically; the live Gemini round-trip is the AC-031 MANUAL step.)

## 5. MANUAL steps for a human (real key / display required)

- **AC-031 (Gemini live sync):** add a real Gemini key in Settings → click "Đồng bộ model" for Gemini →
  confirm the model list populates with friendly `displayName`s; open devtools Network/main log and
  confirm no request body/state contains the key value.
- **AC-037 (translation quality):** with a real key per provider, pick provider+model on Translate,
  run a sample → confirm a sensible translation and that the chosen model was used.
- **AC-042 (Claude/OpenAI live sync):** add real Claude and OpenAI keys → sync each → confirm Claude
  returns all chat models (display_name), OpenAI returns only `gpt-`-prefixed ids. NOTE: OpenAI
  list-models path/response is documented-but-unverified in this env (see break-task.md §Assumptions).
- **AC-036 (selector reload):** on Translate, change the provider selector → confirm the model list
  reloads to that provider's enabled models (or the fallback when unsynced).
- **AC-045 (VN copy render):** open Settings and Translate → confirm all visible copy renders in
  Vietnamese and light/dark theming is consistent.

## 6. Layering / convention checks

- Renderer: no direct `fetch`/`ipcRenderer`/Node — only `window.api` via `lib/api.ts` (grep clean).
- Main services (`translate.ts`, `settings.ts`, `rotation.ts`) hold no Electron/IPC types; only adapters touch network.
- No hardcoded hex in changed UI (grep clean); colors via Tailwind tokens.
- No `Co-Authored-By` / AI-attribution trailer on the branch commits (grep clean; "Claude" appears only as provider prose in bodies).

## 7. Hard-gate to /cr

- [x] `break-task.md` exists (T1–T11 all done)
- [x] Every AC-031…AC-045 has a verdict (10 PASS / 5 MANUAL / 0 FAIL)
- [x] No unresolved FAIL
- [x] Verification green for every side touched (typecheck 0 / lint 0 / test 56 / build ok)

**GATE SATISFIED — ready for `/cr`.** MANUAL items are inherent to the environment (no display / no real
key), not defects; each has repro steps for a human before release.
