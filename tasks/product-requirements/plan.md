# Plan — product-requirements (MVP P0: Epic A/E/F + Epic G + AC-030)

> STATUS: **FINALIZED — approved by user; decisions Q1–Q5 locked.** Not yet handed off to Dev (awaiting explicit `/dev`).
> Scope = MVP P0 only: static text translation + context + tone (Epic A/E/F, AC-001…004),
> multi-provider API-key management (Epic G, AC-005…010), and the SSRF/allowlist
> requirement (AC-030) which applies from MVP because Epic G calls real providers.
> Backlog epics (B/C/D/H/I, INFRA `.lingo`, IDEA-*) are **out of scope for this plan**.
>
> **Locked decisions (user approved all recommendations):**
> - **Q1 = A** — evolve `config.json` to the new shape; legacy `{ apiKey }` is **discarded** (scaffold-era).
> - **Q2 = A** — replace `settings:set-api-key` with `add-key` / `remove-key` / `set-active-provider`.
> - **Q3 = A** — key metadata = index + generic "Key N" label (strictest invariant 4); last-4 mask is an optional follow-up only.
> - **Q4 = B** — status + provider-specific body, conservative default: 401/403 or confirmed permanent quota → remove; 429/5xx/ambiguous → keep.
> - **Q5 = A** — renderer CSP `connect-src` stays `'self'`; SSRF enforced by `ALLOWED_ORIGINS` in main. **AC-030 is read as: "every outbound request goes only to `ALLOWED_ORIGINS`, asserted in main; renderer `connect-src` stays `'self'`."** (Câu chữ gốc trong `requirements.md` AC-030 nên được đọc theo diễn giải này — cần BA đồng bộ 1 dòng khi tiện, không chặn Dev.)
> - **OQ-9** — cloud-privacy consent notice: **deferred** (out of MVP P0 scope).

Traceability anchors (AC-IDs) are immutable and come from
`tasks/product-requirements/requirements.md:137-185`.

---

## 1. Goal

Turn the single-key placeholder scaffold into a real multi-provider translation
feature:

1. Extend static text translation with **source/target + context + tone**, and
   return the **detected language** when source is `auto`.
2. Replace the single-key model (`SettingsData { hasApiKey }`,
   `src/shared/ipc.ts:41-43`) with a **multi-provider key store**
   (`{ gemini: string[], claude: string[], openai: string[] }` + an active
   provider), where the renderer only ever sees **metadata, never a key value**.
3. Replace the placeholder adapter (`src/main/adapters/translate-api.ts:9`) with
   **real per-provider adapters** (Gemini / Claude / OpenAI) behind a common
   interface, each with its own host allowlist.
4. Add **key rotation + auto-remove** per locked decision **D4**: remove a key
   only on `401/403` or permanent quota; keep it on `429/5xx`.
5. Keep all **8 security invariants** intact.

Everything privileged (network, secret, fs) stays in **main** behind validated IPC.
The renderer stays untrusted.

---

## 2. Existing scaffold (confirmed, file:line)

| Concern | Location | Note |
|---|---|---|
| IPC channels | `src/shared/ipc.ts:5-9` | `translate:run`, `settings:get`, `settings:set-api-key` |
| Error codes | `src/shared/ipc.ts:12-16` | 4 codes today |
| `Result<T>` envelope | `src/shared/ipc.ts:18-24` | reused as-is |
| `MAX_TRANSLATE_TEXT` | `src/shared/ipc.ts:26` | reused as-is (AC-003) |
| `TranslateRequest/Data` | `src/shared/ipc.ts:28-38` | **extended** |
| `SettingsData { hasApiKey }` | `src/shared/ipc.ts:41-43` | **breaking change** |
| `Api` preload surface | `src/shared/ipc.ts:50-54`, `src/preload/index.ts:8-14` | **breaking change** |
| Single-key config | `src/main/config/api-key.ts:8-38` | **replaced** by key-store |
| `configFilePath()` | `src/main/config/paths.ts:5-7` | reused (`<userData>/config.json`, D7) |
| `safeJoin()` (unused) | `src/main/config/paths.ts:14-21` | not needed for P0 (no fs path from renderer) |
| Placeholder adapter | `src/main/adapters/translate-api.ts:9-10` | **replaced** by provider adapters |
| Translate service | `src/main/services/translate.ts:8-21` | **rewritten** (rotation) |
| Settings service | `src/main/services/settings.ts:4-16` | **rewritten** (metadata) |
| Translate IPC handler + guard | `src/main/ipc/translate.ts:7-26` | validation **extended** |
| Settings IPC handler | `src/main/ipc/settings.ts:6-15` | **replaced** (add/remove/set-active) |
| IPC registration | `src/main/ipc/index.ts:5-8` | unchanged (same register fns) |
| Window + CSP + navigation | `src/main/index.ts:12-69` | CSP `connect-src` decision (§7, Q5) |
| Renderer bridge wrapper | `src/renderer/src/lib/api.ts:5-9` | **updated** to new surface |
| Translate composable + error map | `src/renderer/src/composables/use-translate.ts:6-29` | new codes + fields |
| Settings store | `src/renderer/src/stores/settings.store.ts:5-29` | **rewritten** (multi-provider) |
| TranslateView | `src/renderer/src/views/TranslateView.vue:10` | add context/tone selectors |
| SettingsView | `src/renderer/src/views/SettingsView.vue:28-62` | multi-provider key UI |
| `LANGUAGES` constant | `src/shared/types.ts:11-19` | reused; context/tone added alongside |
| Router | `src/renderer/src/router/index.ts:7-10` | unchanged (no new route) |

No new route is needed — the two existing views (`/`, `/settings`) absorb the work.

---

## 3. IPC contract delta (`src/shared/`)

### 3.1 Channel names — `src/shared/ipc.ts`

```ts
export const IPC = {
  translateRun: 'translate:run',                 // kept, richer payload
  settingsGet: 'settings:get',                   // kept, richer response
  settingsAddKey: 'settings:add-key',            // NEW
  settingsRemoveKey: 'settings:remove-key',      // NEW
  settingsSetActiveProvider: 'settings:set-active-provider', // NEW
} as const
```

**Breaking:** `settings:set-api-key` (`src/shared/ipc.ts:8`) is **removed** and
replaced by the three explicit channels above. One named operation per channel
keeps the preload allowlist auditable (invariant 2). See trade-off Q2.

### 3.2 Providers, context, tone — NEW `src/shared/providers.ts`

Centralized so a new provider/context/tone is a one-line change (FR-E1/FR-F1, AC-004).

```ts
export type Provider = 'gemini' | 'claude' | 'openai'
export const PROVIDERS: readonly Provider[] = ['gemini', 'claude', 'openai'] as const
export interface ProviderOption { id: Provider; label: string }
export const PROVIDER_OPTIONS: readonly ProviderOption[] = [
  { id: 'gemini', label: 'Google Gemini' },
  { id: 'claude', label: 'Anthropic Claude' },
  { id: 'openai', label: 'OpenAI' },
] as const

export type ContextId = 'general' | 'it'
export interface ContextOption { id: ContextId; label: string }
export const CONTEXTS: readonly ContextOption[] = [
  { id: 'general', label: 'General' },
  { id: 'it', label: 'IT / Technical' },
] as const
export const DEFAULT_CONTEXT: ContextId = 'general'

export type ToneId = 'neutral' | 'polite' | 'apology' | 'thanks'
export interface ToneOption { id: ToneId; label: string }
export const TONES: readonly ToneOption[] = [
  { id: 'neutral', label: 'Neutral' },
  { id: 'polite', label: 'Polite' },
  { id: 'apology', label: 'Apology' },
  { id: 'thanks', label: 'Thanks' },
] as const
export const DEFAULT_TONE: ToneId = 'neutral'
```

Runtime guards live next to these constants (used by main validation, invariant 3):
`isProvider(x): x is Provider`, `isContextId`, `isToneId` (membership checks against
the frozen arrays — no `any`, narrow `unknown`).

### 3.3 Translate request/response — `src/shared/ipc.ts`

```ts
export interface TranslateRequest {
  text: string
  from: string            // 'auto' or a LANGUAGES code
  to: string
  context: ContextId      // NEW
  tone: ToneId            // NEW
}

export interface TranslateData {
  translated: string
  from: string
  to: string
  detectedLanguage: string | null   // NEW — populated when from === 'auto' (FR-A4, AC-001)
}
```

### 3.4 Settings metadata — `src/shared/ipc.ts` (**metadata only, no key values**)

```ts
export interface KeyMetadata {
  index: number      // stable position for removal; NOT derived from the key value
  label: string      // e.g. "Key 1" (see Q3 for optional last-4 masking)
}
export interface ProviderMetadata {
  provider: Provider
  keyCount: number
  keys: KeyMetadata[]
}
export interface SettingsData {
  activeProvider: Provider
  providers: ProviderMetadata[]   // one entry per PROVIDERS
}
```

Invariant 4: this shape is the entire settings surface — no field carries a key
value or any secret material (AC-005, AC-010).

### 3.5 Preload surface — `src/shared/ipc.ts` `Api` + `src/preload/index.ts`

```ts
export interface Api {
  translate(req: TranslateRequest): Promise<Result<TranslateData>>
  getSettings(): Promise<Result<SettingsData>>
  addKey(provider: Provider, key: string): Promise<Result<SettingsData>>
  removeKey(provider: Provider, index: number): Promise<Result<SettingsData>>
  setActiveProvider(provider: Provider): Promise<Result<SettingsData>>
}
```

`setApiKey` (`src/shared/ipc.ts:53`, `src/preload/index.ts:11`) is removed. Preload
stays a fixed allowlist of named methods — no `ipcRenderer`, no generic `invoke`
(invariant 2).

### 3.6 Error codes — `src/shared/ipc.ts:12-16` (centralized, NFR-5)

```ts
export type ErrorCode =
  | 'INVALID_INPUT'
  | 'MISSING_API_KEY'        // active provider has zero keys configured
  | 'TRANSLATE_FAILED'       // generic/unexpected failure
  | 'CONFIG_WRITE_FAILED'
  | 'INVALID_PROVIDER'       // NEW — provider arg not in PROVIDERS (validation)
  | 'ALL_KEYS_EXHAUSTED'     // NEW — all keys removed as permanently invalid (AC-009)
  | 'PROVIDER_UNAVAILABLE'   // NEW — every key failed with a TEMPORARY error; kept (AC-008)
```

- `MISSING_API_KEY` vs `ALL_KEYS_EXHAUSTED`: former = provider array empty at the
  start of the request; latter = the array became empty *during* rotation because
  every key was permanently invalid. Both guide the user to add a key, but the
  distinction is asked for by AC-009 and lets the UI phrase it correctly.
- `PROVIDER_UNAVAILABLE` is the terminal code when keys are kept (429/5xx) — the UI
  says "try again later" rather than "add a key".

---

## 4. Multi-provider adapter architecture

New folder `src/main/adapters/providers/` (the old `translate-api.ts` is deleted):

```
src/main/adapters/providers/
├── types.ts      # TranslationProvider, TranslateCall, ProviderResult, ProviderError
├── origins.ts    # PROVIDER_ORIGINS — per-provider host allowlist (SSRF, invariant 7)
├── prompt.ts     # buildTranslatePrompt(call) — shared prompt from context+tone (DRY)
├── gemini.ts
├── claude.ts
├── openai.ts
└── index.ts      # providerRegistry: Record<Provider, TranslationProvider>
```

### 4.1 Common interface — `types.ts`

```ts
export interface TranslateCall {
  text: string; from: string; to: string; context: ContextId; tone: ToneId
}
export interface ProviderResult { translated: string; detectedLanguage: string | null }

export type ProviderFailureKind = 'permanent' | 'temporary'
export class ProviderError extends Error {
  constructor(public readonly kind: ProviderFailureKind, message: string) { super(message) }
}

export interface TranslationProvider {
  readonly id: Provider
  translate(call: TranslateCall, apiKey: string): Promise<ProviderResult>
}
```

Each adapter:
1. Asserts the target URL's origin is in **its** allowlist before `fetch`
   (same pattern as `src/main/adapters/translate-api.ts:12-17`) — the URL is a
   compile-time constant, never renderer-derived (invariant 7, AC-030).
2. Builds the provider-specific request. Because all three providers are LLMs, the
   adapter sends a **prompt** (from `prompt.ts`) that embeds context + tone + the
   language pair and asks for a strict JSON reply `{ translated, detectedLanguage }`;
   the adapter parses it with `JSON.parse` + a type guard (no `eval`, invariant 8).
3. Maps failures to `ProviderError` with a `kind` (see Q4). Each adapter owns its
   own status/body classification (SRP) so the service stays provider-agnostic.

`prompt.ts` is the extension seam for D3 (media): a future multimodal adapter reuses
the same `TranslationProvider` interface with an image/audio-bearing call.

### 4.2 Host allowlist — `origins.ts`

```ts
export const PROVIDER_ORIGINS: Record<Provider, string> = {
  gemini: 'https://generativelanguage.googleapis.com',
  claude: 'https://api.anthropic.com',
  openai: 'https://api.openai.com',
}
export const ALLOWED_ORIGINS: ReadonlySet<string> = new Set(Object.values(PROVIDER_ORIGINS))
```

`ALLOWED_ORIGINS` is the **single source** for the SSRF allowlist. The CSP builder
in `src/main/index.ts` imports it (see Q5) so allowlist and CSP can't drift.

> Provider endpoints/model IDs must be verified against current provider docs during
> implementation (Dev step). The origins above are the stable API hosts.

### 4.3 Rotation + auto-remove (service layer, D4)

Pure logic in `src/main/services/translate.ts`, free of Electron/IPC types
(unit-testable with a fake `TranslationProvider` — AC-006/007/008). Dependencies
injected: the provider instance + a key-store port (`getKeys`, `removeKeyAt`).

```
runTranslation(call, provider, keyStore):
  keys = keyStore.getKeys(provider.id)
  if keys.length === 0 -> { ok:false, MISSING_API_KEY }

  idx = 0
  while idx < keyStore.getKeys(provider.id).length:      # live array; shrinks on remove
    key = keyStore.getKeys(provider.id)[idx]
    try:
      r = await provider.translate(call, key)             # AC-006: key[0] used first
      return { ok:true, data: { ...r, from, to } }
    catch ProviderError e:
      if e.kind === 'permanent':
        keyStore.removeKeyAt(provider.id, idx)            # AC-007: 401/403/permanent quota -> remove
        # idx unchanged: array shrank, next key is now at idx
      else:  # 'temporary'
        idx++                                             # AC-008: 429/5xx -> keep, try next
    catch (unknown non-ProviderError):
      return { ok:false, TRANSLATE_FAILED }

  # loop ended without success
  if keyStore.getKeys(provider.id).length === 0 -> { ok:false, ALL_KEYS_EXHAUSTED }   # AC-009
  else -> { ok:false, PROVIDER_UNAVAILABLE }             # keys remain, all temp-failed
```

AC mapping: AC-006 (key[0] first), AC-007 (permanent → remove key[0], succeed on
key[1]), AC-008 (temporary → keep), AC-009 (empty → exhausted). The service never
returns a key or a raw error across IPC (NFR-5).

---

## 5. Process boundaries & layering

| Layer | Files | Responsibility |
|---|---|---|
| **shared** | `ipc.ts`, `providers.ts`, `types.ts` | Channel names, request/response types, provider/context/tone constants + guards. No runtime logic beyond membership guards. |
| **renderer** | views → composable/store → `lib/api.ts` → `window.api` | UI only. Selectors for context/tone/provider; key input; renders metadata. Never sees a key value, never `fetch`/`ipcRenderer`. |
| **preload** | `index.ts` | Fixed allowlist mapping each `Api` method to one channel. |
| **main / ipc** | `ipc/translate.ts`, `ipc/settings.ts` | Validate every arg (type/shape/range/membership), then delegate. No business rules. |
| **main / services** | `services/translate.ts`, `services/settings.ts` | Rotation + auto-remove (D4); metadata assembly. No Electron/IPC types. |
| **main / adapters** | `adapters/providers/*` | The only network edge. Per-provider host allowlist, prompt build, failure classification. |
| **main / config** | `config/key-store.ts`, `config/paths.ts` | Read/write `<userData>/config.json`; hold keys. The only place a key value exists. |

Data flow (translate): `TranslateView` → `use-translate` → `lib/api.translate` →
`window.api.translate` → preload → `ipc/translate` (validate) →
`services/translate.runTranslation` → `providerRegistry[active]` (adapter) → provider host.

---

## 6. Config storage model — `src/main/config/key-store.ts` (replaces `api-key.ts`)

Same file `<userData>/config.json` (D7, `paths.ts:5-7`), evolved shape, `mode 0o600`:

```ts
interface ConfigShape {
  activeProvider: Provider
  providers: { gemini: string[]; claude: string[]; openai: string[] }
}
```

Functions (all main-only; the raw key never leaves this module except into an adapter):
`readConfig()`, `getActiveProvider()`, `setActiveProvider(p)`, `getKeys(p)`,
`addKey(p, key)`, `removeKeyAt(p, index)`, `getMetadata(): SettingsData`.

Malformed/missing config → defaults (`activeProvider: 'gemini'`, empty arrays) — a
normal first-run state, mirroring `api-key.ts:20-23`. Legacy `{ apiKey }` files: see Q1.

---

## 7. Security invariants — what this plan touches

| # | Invariant | Impact & how it's preserved |
|---|---|---|
| 1 | Context isolation / sandbox | Untouched (`src/main/index.ts:44-46`). |
| 2 | Preload allowlist | **Touched** — surface changes to 5 named methods; still no `ipcRenderer`/generic invoke. |
| 3 | Validate every IPC arg | **Touched** — new args (`context`, `tone`, `provider`, `index`, `key`) all validated in `ipc/translate.ts` + `ipc/settings.ts` via the shared guards; `index` range-checked; `key` non-empty string. |
| 4 | Secret in main | **Central risk** — keys live only in `key-store.ts`; `SettingsData` carries metadata only; adapters receive the key by argument, never log it. AC-005/010. |
| 5 | Path confinement | Not exercised in P0 (no renderer-supplied fs path). `safeJoin` stays for backlog. |
| 6 | Navigation + CSP | **Touched** — `connect-src` decision (Q5). Navigation guards (`index.ts:54-62`) unchanged. |
| 7 | No SSRF | **Central risk** — outbound only from main to `ALLOWED_ORIGINS`; each adapter asserts its origin; URLs are constants. AC-030. |
| 8 | No dynamic exec / no v-html | Provider JSON parsed via `JSON.parse` + guard; renderer renders translated text as `{{ text }}` (existing `TranslateView.vue:83`), no `v-html`. |

---

## 8. Design decisions — RESOLVED (user approved all recommendations)

All five resolved as recommended (see the locked-decisions block at the top): **Q1=A,
Q2=A, Q3=A, Q4=B, Q5=A**. The option tables below are retained for the rationale record.

### Q1 — Config file model
| Option | Pros | Cons |
|---|---|---|
| **A. Evolve `config.json` to new shape** | one file, reuses `paths.ts`; consistent with D7 | needs a tiny legacy-`apiKey` migration |
| B. Separate `keys.json` | isolates secret file | second file to gitignore + manage |
| C. File under `.lingo` | groups with future artefacts | pulls INFRA (backlog) forward |
**Recommend A.** Legacy migration: if an old `{ apiKey }` exists and no `providers`,
**discard it** (scaffold-era, provider unknown) and start clean — the user re-adds
keys once. (Alternative: keep but unassigned — messier. Confirm the discard is OK.)

### Q2 — Replace vs keep `settings:set-api-key`
| Option | Pros | Cons |
|---|---|---|
| **A. Replace with add/remove/set-active channels** | explicit, matches array model, auditable allowlist | breaking (fine — pre-release scaffold) |
| B. Keep `set-api-key`, overload it | fewer channel renames | vague semantics, harder validation |
**Recommend A.**

### Q3 — Key metadata shown to renderer
| Option | Pros | Cons |
|---|---|---|
| **A. Index + generic label ("Key 1")** | zero key material leaves main (strictest invariant 4) | plainer UX |
| B. Index + last-4 mask ("…a1b2") | easier to tell keys apart; FR-G4 permits it | last-4 is still a sliver of the secret in IPC/DOM |
**Recommend A** for MVP (Security ≥ everything). B is a low-cost follow-up if the
user wants nicer UX — FR-G4 explicitly allows it.

### Q4 — Permanent vs temporary failure detection (D4)
| Option | Pros | Cons |
|---|---|---|
| A. HTTP status only | simplest | misses "permanent quota" that some providers signal in the body, not the status |
| **B. Status + provider-specific body, conservative default** | honors D4 (401/403 + permanent quota → remove; 429 → keep); each adapter owns its mapping | a little provider-specific code |
| C. Any 4xx → permanent | aggressive | would delete keys on transient/ambiguous 4xx — violates D4 |
**Recommend B**, defaulting to **temporary** unless clearly permanent: `401/403` →
permanent; a provider-confirmed non-recoverable quota → permanent; `429` and `5xx`
and anything ambiguous → temporary (never delete on doubt). Matches D4 exactly.

### Q5 — CSP `connect-src` vs AC-030 wording (**needs a decision**)
AC-030 asks that `connect-src` CSP match the provider host list. But in this
architecture **main does all networking via Node `fetch`**, which is *not* governed
by the renderer's CSP (`src/main/index.ts:12-18` documents exactly this — renderer
`connect-src` is `'self'`). The real SSRF control is `ALLOWED_ORIGINS` in main.

| Option | Security posture | AC-030 literal match |
|---|---|---|
| **A. Keep renderer `connect-src 'self'`; enforce SSRF via `ALLOWED_ORIGINS` in main** | tightest — renderer still cannot reach any external host | satisfies the *intent* (no stray hosts) but not the literal wording |
| B. Add provider hosts to renderer `connect-src` | **weaker** — would permit the renderer to connect directly to providers | matches wording, contradicts the trust boundary |
**Recommend A.** Adding provider hosts to the renderer CSP would *loosen* the boundary
for no benefit (the renderer never calls providers). Proposed AC-030 reading:
"every outbound request goes only to `ALLOWED_ORIGINS`, asserted in main; the renderer
CSP `connect-src` stays `'self'`." **Please confirm this interpretation of AC-030.**

---

## 9. Task breakdown (ordered, ~1 commit each)

| # | Task | Files (main new / *edit*) | AC |
|---|---|---|---|
| T1 | Shared contract: provider/context/tone constants + guards | `src/shared/providers.ts` (new) | AC-004 |
| T2 | Shared contract: extend `TranslateRequest/Data`, new `SettingsData`, new error codes, channel names, `Api` | *`src/shared/ipc.ts`* | AC-001,003,005,009 |
| T3 | Key-store: multi-provider `config.json` (read/write, metadata, migration) | `src/main/config/key-store.ts` (new); delete `api-key.ts` | AC-005,010 |
| T4 | Provider adapters: interface, origins, prompt, gemini/claude/openai, registry | `src/main/adapters/providers/*` (new); delete `translate-api.ts` | AC-002,030 |
| T5 | Settings service: metadata assembly + add/remove/set-active | *`src/main/services/settings.ts`* | AC-005,009,010 |
| T6 | Translate service: rotation + auto-remove (D4) | *`src/main/services/translate.ts`* | AC-006,007,008,009 |
| T7 | IPC handlers: validate context/tone (translate); provider/index/key (settings) | *`src/main/ipc/translate.ts`*, *`src/main/ipc/settings.ts`* | AC-001,003,005 |
| T8 | Preload allowlist: new `Api` methods | *`src/preload/index.ts`* | invariant 2 |
| T9 | Security: `ALLOWED_ORIGINS` wired into CSP builder per Q5 | *`src/main/index.ts`* | AC-030 |
| T10 | Renderer bridge + store: `lib/api.ts`, `settings.store.ts` | *`src/renderer/src/lib/api.ts`*, *`.../stores/settings.store.ts`* | AC-005,009 |
| T11 | Renderer UI: context/tone selectors + detected-lang display; multi-provider key UI; new error text | *`TranslateView.vue`*, *`SettingsView.vue`*, *`use-translate.ts`* | AC-001,003,004,005,009 |
| T12 | Unit tests (Vitest) with fake adapter/key-store | `*.test.ts` alongside services/ipc | AC-002,003,004,005,006,007,008,009,010 |

Order rationale: shared types (T1–T2) unblock both sides; main core (T3–T7) before
preload (T8); security wiring (T9) once origins exist; renderer (T10–T11) last; tests
(T12) verify the AC that don't need a live provider. T4 and T5/T6 can proceed in
parallel once T2 lands.

---

## 10. AC-ID coverage (AC-001…010 + AC-030)

| AC | Covered by | Verification |
|---|---|---|
| AC-001 | T2, T6, T7, T11 | translate returns `detectedLanguage` when `from='auto'`; UI shows it. `pnpm dev` |
| AC-002 | T4 | prompt carries context+tone — unit assert on built request; result quality `MANUAL` |
| AC-003 | T2, T7, T12 | empty / `> MAX_TRANSLATE_TEXT` → `INVALID_INPUT`, provider not called (unit) |
| AC-004 | T1, T12 | add a context/tone in one place; import test confirms single source |
| AC-005 | T3, T5, T7, T11 | add 2 gemini keys → config array written; `getSettings` returns metadata only (unit) |
| AC-006 | T6, T12 | fake adapter records key → asserts `key[0]` used first |
| AC-007 | T6, T12 | fake adapter: key[0]→401 (permanent) → removed, key[1] succeeds; array shrinks |
| AC-008 | T6, T12 | fake adapter: key[0]→429 (temporary) → key retained; final `PROVIDER_UNAVAILABLE` |
| AC-009 | T3, T5, T6, T11, T12 | empty active provider → `MISSING_API_KEY`; drained → `ALL_KEYS_EXHAUSTED`; no key in payload |
| AC-010 | T2, T3, T5, T8, T12 | grep IPC/renderer/log surface — no key value anywhere; `SettingsData` metadata-only |
| AC-030 | T4, T9 | every adapter asserts `ALLOWED_ORIGINS`; CSP wired per Q5; no stray host |

Verification loop before any "done" claim: `pnpm typecheck && pnpm lint && pnpm test`;
`pnpm build` (shared touches both bundles); manual `pnpm dev` + invariant re-check for
the IPC/preload/CSP/networking changes (T4/T7/T8/T9) — per `verification-loop.md`.

---

## 11. Risks / open questions

- **Q1–Q5 (§8)** — RESOLVED (Q1=A, Q2=A, Q3=A, Q4=B, Q5=A).
- **OQ-9 (privacy consent, requirements:210):** **deferred** by user — not in MVP P0.
  Revisit as a follow-up before any release that ships cloud calls to end users.
- **Provider request contracts:** exact endpoints, model IDs, and response shapes for
  Gemini/Claude/OpenAI must be verified against live docs during T4 (not from memory).
  The host origins (§4.2) are stable; the request bodies will be provider-specific.
- **AC-002 / result quality** is inherently `MANUAL` — needs a real key to judge tone.

---

## 12. Handoff summary for Dev (after approval)

- Build order = T1 → T12 (§9); T4 and T5/T6 parallelizable after T2.
- Contract is frozen in `src/shared/` first (T1–T2) — code both sides against it.
- Keep the key in `key-store.ts` only; `SettingsData` is metadata-only; adapters get
  the key by argument and never log it (invariants 4).
- SSRF gate = `ALLOWED_ORIGINS` asserted in every adapter (invariant 7); URLs are
  constants.
- Rotation follows the D4 pseudocode in §4.3 exactly — permanent removes, temporary
  keeps.
- Do not weaken `contextIsolation`/`sandbox`/CSP to make a provider call work.
