# Plan — document-translation (Epic C — Document Translation)

> STATUS: **APPROVED — ready for /dev.** Frozen requirements: `tasks/document-translation/requirements.md` (AC-066…AC-075, FR-C1..C6, NFR-C1..C7). Open questions resolved by the user (recommended defaults accepted): **OQ-C1 = A** (paragraph-packed chunking), **OQ-C2 = A** (`.lingo/glossary.json` dedicated store), **OQ-C3 = A** (native save dialog, same ext as source), **Clarifying Q1 = (a)** (gate the document flow in this epic; consent flag + Settings toggle built as shared infra, text/grammar retrofit deferred to a follow-up). No AC-ID from any other epic is used.
>
> Evidence: every existing path is cited `file:line` from the verified scaffold; everything not yet on disk is marked **new**.

## Goal

Add a document-translation flow: the user picks one `.txt`/`.md` file (D10 first stage), main reads it, chunks it while respecting `MAX_TRANSLATE_TEXT`, protects glossary keywords, translates each chunk through the **existing** provider pipeline, re-joins preserving structure, and shows/saves the result — all behind a one-time **cloud-consent gate** (D8). Every privileged step (fs, network, key) stays in main behind validated IPC; the renderer never sees a filesystem path or a key.

## Architecture delta (per process)

### shared (`src/shared/`)
- `ipc.ts` — **extend**: new channels, new error codes, new request/response types, extend `SettingsData` with a consent flag, extend `Api`. Add `MAX_DOCUMENT_BYTES` + `SUPPORTED_DOC_EXTS`.
- `glossary.ts` — **new**: context-derived protected-term constants keyed by `ContextId` (single source of truth, mirrors `providers.ts` pattern) + an `isGlossaryTerm`/validation guard.

### main (`src/main/`)
- `config/key-store.ts` — **extend `ConfigShape`** (`:21-28`) with `consentCloud: boolean` (non-secret, D8); legacy-safe parse (default `false`) via the existing `readConfig()` legacy path (`:98-121`); add `getConsent()/setConsent()`. Extend `getMetadata()` (`:232-249`) to surface the consent flag in `SettingsData`.
- `config/glossary-store.ts` — **new** (if OQ-C2 = A): user glossary persisted in `.lingo/glossary.json` via `readLingoJson`/`writeLingoJson` (`src/main/config/lingo-store.ts:20-31`); first-run-missing returns `[]`. (If OQ-C2 = B, this collapses into a `glossary: string[]` field on `ConfigShape` instead.)
- `adapters/providers/types.ts` — **extend** `TranslateCall` (`:4-11`) with optional `protectedTerms?: readonly string[]` (main-only type; the public IPC `TranslateRequest` is left unchanged — glossary is confined to the document path, no breaking change to Epic A/J).
- `adapters/providers/prompt.ts` — **extend** `buildTranslatePrompt` (`:19-34`) to append a "keep these terms verbatim, do not translate" instruction when `protectedTerms` is present.
- `services/document-source.ts` — **new**: a main-side `Map<token, { absPath, ext }>` populated by the pick dialog; a confined reader that reads the picked absolute path (main-owned, never renderer-supplied) OR a `.lingo` relative path via `resolveLingoPath` (`src/main/config/paths.ts:39-49`). Enforces `MAX_DOCUMENT_BYTES` + extension allowlist. This is the module that keeps the renderer from ever naming a filesystem path.
- `services/chunk-document.ts` — **new**: pure structure-aware chunker (paragraph-packed, OQ-C1) — free of Electron/IPC/fs types, fully unit-testable; `chunk(text): string[]` and `rejoin(parts, original): string`.
- `services/translate-document.ts` — **new**: orchestration — consent gate → read+format validate → chunk → assemble glossary (context constants + persisted user terms) → per-chunk translate via `rotateOverKeys` (`src/main/services/rotation.ts:21-46`) reusing `providerRegistry[req.provider].translate` + `isModelAllowed` (`key-store.ts:221-225`) → rejoin → error mapping. Mirrors `runTranslation`'s injectable shape (`services/translate.ts:18-45`) for testability.
- `ipc/document.ts` — **new**: handlers for `document:pick` (opens `dialog.showOpenDialog`, main-owned), `document:translate`, `document:save` (opens `dialog.showSaveDialog` or writes `.lingo` per OQ-C3). Validates every arg (invariant 3).
- `ipc/glossary.ts` — **new**: `glossary:get/add/remove` handlers (validate term is a non-empty trimmed string).
- `ipc/settings.ts` — **extend** with `settings:set-consent` handler (validate boolean).
- `ipc/index.ts` — **extend** `registerIpc()` (`:6-10`) to register the new handlers.

### preload (`src/preload/index.ts:8-22`)
- **Extend the allowlist** with named methods (one per operation, no raw `ipcRenderer`, no generic invoke — invariant 2): `pickDocument`, `translateDocument`, `saveDocument`, `getGlossary`, `addGlossaryTerm`, `removeGlossaryTerm`, `setConsent`.

### renderer (`src/renderer/src/`)
- `router/index.ts` (`:7-10`) — **add** route `/document` → `DocumentView.vue` **new**.
- `views/DocumentView.vue` — **new**: pick button → filename/metadata → provider/model/context/tone selectors (reuse `settings.store.ts` `defaultModelFor`/`enabledModelsFor`) → translate → **plain-text** result render (`<pre>`/textarea, **no `v-html`** — invariant 8, NFR-C7) → save button. Consent modal + glossary editor.
- `composables/use-document-translate.ts` — **new**: wraps the bridge, holds `loading/error/result/chunkCount`, maps `error.code` → `ERROR_TEXT` (mirrors `use-translate.ts:6-28`).
- `stores/settings.store.ts` — **extend** with `consentCloud` state + `setConsent`, and glossary state + `getGlossary/addGlossaryTerm/removeGlossaryTerm` (client metadata only).
- `lib/api.ts` (`:6-18`) — **extend** with thin wrappers for each new bridge method.
- `lib/copy.ts` — **extend** `COPY` with a `document` section + consent/glossary copy; **extend** `ERROR_TEXT` (`:76-86`) with the 4 new codes (Vietnamese).

## IPC contract (new)

Channel names (added to `IPC` in `src/shared/ipc.ts:7-18`):

| Channel const | String | Direction / purpose |
|---|---|---|
| `documentPick` | `document:pick` | main opens open-dialog, returns picked-file metadata + opaque token |
| `documentTranslate` | `document:translate` | main reads (via token) + chunks + translates + rejoins |
| `documentSave` | `document:save` | main opens save-dialog / writes `.lingo`, persists translated text |
| `glossaryGet` | `glossary:get` | return persisted user glossary terms |
| `glossaryAdd` | `glossary:add` | persist a user glossary term |
| `glossaryRemove` | `glossary:remove` | remove a user glossary term |
| `settingsSetConsent` | `settings:set-consent` | write the non-secret consent flag (D8) |

New error codes (added to `ErrorCode` in `src/shared/ipc.ts:20-30`):

| Code | Meaning |
|---|---|
| `UNSUPPORTED_FORMAT` | picked file's extension not in `SUPPORTED_DOC_EXTS` (no provider call) — AC-067 |
| `DOC_READ_FAILED` | file read / size-limit / decode failure — AC-074 |
| `DOC_TRANSLATE_FAILED` | unexpected failure during the chunk-translate loop — AC-074 |
| `CLOUD_CONSENT_REQUIRED` | consent flag is false; content must not leave the machine — AC-070 |

Request/response types (`src/shared/ipc.ts`, **new**):

```ts
export const MAX_DOCUMENT_BYTES = 2_000_000 // reject oversized files before read (DoS guard)
export const SUPPORTED_DOC_EXTS = ['.txt', '.md'] as const // D10 stage 1

export interface PickedDocument {
  token: string        // opaque handle; main maps it to the absolute path — renderer never sees the path
  name: string         // basename for display
  ext: string          // lowercased extension
  sizeBytes: number
}

export interface DocumentTranslateRequest {
  token: string        // from PickedDocument (or a .lingo relative path variant, confined in main)
  from: string
  to: string
  context: ContextId
  tone: ToneId
  provider: Provider   // main uses this, re-validated
  model: string        // re-validated via isModelAllowed before use (AC-038 parity)
  // NOTE: no glossary field — main assembles protected terms from the context
  // constants + persisted user glossary server-side (AC-069). Renderer cannot inject.
}

export interface DocumentTranslateData {
  translated: string           // rejoined, structure preserved
  chunkCount: number
  detectedLanguage: string | null
}

export interface DocumentSaveRequest {
  content: string
  suggestedName?: string       // main derives the actual path from the save dialog (invariant 5)
}

export interface DocumentSaveData {
  saved: boolean
  savedName: string            // basename only — never an absolute path back to the renderer
}
```

Extend `SettingsData` (`src/shared/ipc.ts:112-117`) with `consentCloud: boolean`.

Preload method signatures (added to `Api`, `src/shared/ipc.ts:124-135`):

```ts
pickDocument(): Promise<Result<PickedDocument | null>>              // null = user cancelled dialog
translateDocument(req: DocumentTranslateRequest): Promise<Result<DocumentTranslateData>>
saveDocument(req: DocumentSaveRequest): Promise<Result<DocumentSaveData>>
getGlossary(): Promise<Result<string[]>>
addGlossaryTerm(term: string): Promise<Result<string[]>>
removeGlossaryTerm(term: string): Promise<Result<string[]>>
setConsent(consent: boolean): Promise<Result<SettingsData>>
```

## Trust-boundary / security design (8 invariants)

1. **Context isolation + sandbox** — no `BrowserWindow`/`webPreferences` change (`src/main/index.ts:45-51`). ✔
2. **Preload allowlist** — only the named methods above are added; still no raw `ipcRenderer`, no generic invoke. ✔
3. **Validate every IPC arg in main** — token is a non-empty string looked up in the main-side map (a forged/unknown token → `INVALID_INPUT`); `DocumentTranslateRequest`/`DocumentSaveRequest` shape-checked like `isTranslateRequest` (`src/main/ipc/translate.ts:8-25`); model re-validated via `isModelAllowed`; glossary term trimmed non-empty; consent strictly boolean.
4. **Secret in main** — document content is sent to the provider **only inside main** via the existing adapters; the API key is read in `key-store.ts` and never enters the envelope. Renderer receives translated text + metadata only (AC-075).
5. **Path confinement** — the **source path is main-owned** (from `dialog.showOpenDialog`), stored in the token map, never accepted from the renderer; any `.lingo` relative path goes through `resolveLingoPath` (`src/main/config/paths.ts:39-49`); the **save path is main-owned** (from `dialog.showSaveDialog`) or `.lingo`-confined. A renderer-supplied `..`/absolute value can only arrive as a token (rejected: not in map) or a `.lingo` relative path (rejected by `safeJoin`/`resolveLingoPath`) → `INVALID_INPUT` (AC-072).
6. **Navigation + CSP** — unchanged. `connect-src 'self'` stays (`src/main/index.ts:31`); all network is main's Node fetch. ✔
7. **No SSRF** — reuses `providerRegistry` + `assertAllowlisted`/`ALLOWED_ORIGINS` (`src/main/adapters/providers/origins.ts:7-24`); **no new host, no CSP change** (AC-075). ✔
8. **No dynamic exec / no v-html** — provider reply parsed with `JSON.parse` (existing `parseProviderReply`); the translated document is rendered as **plain text** (`<pre>`/textarea), never `v-html`/`innerHTML` (NFR-C7, AC-019 parity).

## Chunking strategy (OQ-C1 — recommended A, awaiting confirm)

Paragraph-packed: split source on blank-line boundaries (`/\n\s*\n/`), greedily pack whole blocks into chunks ≤ `MAX_TRANSLATE_TEXT` (5000, `src/shared/ipc.ts:40`), translate each chunk, rejoin with the original separators so markdown headings/lists/paragraphs and `.txt` paragraph breaks survive. A single block larger than the limit falls back to a hard length/sentence split. Chunks are translated **sequentially** so key rotation state (`rotateOverKeys`) stays consistent across the document.

## Glossary design (FR-C3 / IDEA-2)

- **Context-derived terms**: a `GLOSSARY_BY_CONTEXT: Record<ContextId, readonly string[]>` in `src/shared/glossary.ts` (**new**) — e.g. `it` → common technical terms/commands to keep verbatim; single source of truth (mirrors `providers.ts`).
- **User-declared terms**: persisted (OQ-C2) and loaded by main; the document service unions context terms + user terms, dedupes, and passes them as `protectedTerms` on each chunk's `TranslateCall`. `buildTranslatePrompt` instructs the provider to keep them unchanged.
- The renderer never sends the glossary on the translate request — main assembles it server-side, so a persisted term auto-applies to later translations (AC-069).

## Consent design (FR-C5 / D8)

- Flag `consentCloud: boolean` lives in `config.json` (`ConfigShape`) as a **non-secret app setting** — never in `.lingo`, never a secret. Legacy files without it read as `false` (legacy-safe `readConfig`).
- `translate-document.ts` checks it **before** any read/network; false → `CLOUD_CONSENT_REQUIRED`, no provider call (AC-070).
- Surfaced in `SettingsData.consentCloud`; a **Settings toggle** and a **first-use consent modal** both write it via `settings:set-consent` (AC-071).
- **Scope decision (see Clarifying Q1):** the gate is wired into the document flow for this epic (satisfies AC-070 exactly); the flag + toggle are built as shared infra so the merged text/grammar flows can be retrofitted in a small follow-up without churn.

## Save design (OQ-C3 — recommended A, awaiting confirm)

Native `dialog.showSaveDialog` with default filename `<sourceName>.<sourceExt>`; main owns the chosen path (invariant 5). Alternative B (auto-write to `.lingo/documents/…` via `resolveLingoPath`) is available later for in-app history (IDEA-6).

## Task breakdown (ordered, commit-sized)

| # | Scope (process) | What | Verify |
|---|---|---|---|
| T1 | shared | `ipc.ts`: add channels, 4 error codes, `MAX_DOCUMENT_BYTES`, `SUPPORTED_DOC_EXTS`, request/response types, `SettingsData.consentCloud`, `Api` methods. Add `shared/glossary.ts` (context terms + guard). | `pnpm typecheck` |
| T2 | main/config | Extend `ConfigShape` with `consentCloud` (legacy-safe parse) + `getConsent/setConsent`; surface in `getMetadata`. Add glossary persistence (`.lingo/glossary.json` store per OQ-C2=A, or `ConfigShape.glossary` per B) + get/add/remove. | `pnpm test` (config unit) |
| T3 | main/adapters | Extend `TranslateCall` with `protectedTerms?`; enrich `buildTranslatePrompt`; unit-test that terms appear in the prompt and absence is a no-op. | `pnpm test` (prompt) |
| T4 | main/services | `document-source.ts` (token map + confined reader + size/ext guard), `chunk-document.ts` (pure chunker), `translate-document.ts` (consent gate → read → chunk → glossary → per-chunk rotation translate → rejoin → error map). Unit tests: chunking, consent gate, unsupported ext, oversized, error mapping, glossary assembly — with fake provider/store. | `pnpm test` |
| T5 | main/ipc | `ipc/document.ts` (pick/translate/save + dialogs), `ipc/glossary.ts`, extend `ipc/settings.ts` with `set-consent`, register all in `ipc/index.ts`. Arg validation + path confinement. Handler-level unit tests. | `pnpm typecheck && pnpm test` |
| T6 | preload | Add the 7 named methods to the `Api` impl (`src/preload/index.ts`). | `pnpm typecheck` |
| T7 | renderer/lib+store | Extend `lib/api.ts` wrappers; extend `settings.store.ts` (consent + glossary state); extend `lib/copy.ts` (`COPY.document` + consent/glossary copy + 4 `ERROR_TEXT` entries). | `pnpm typecheck && pnpm lint` |
| T8 | renderer/view | `DocumentView.vue` + `/document` route; `use-document-translate.ts`; consent modal; glossary editor; plain-text result render (no v-html); Tailwind + `useTheme()`. | `pnpm typecheck && pnpm lint && pnpm build` |
| T9 | verification | Full loop + manual `pnpm dev` smoke: security invariants re-check (token model, no key in payload, connect-src, no v-html), MANUAL AC-066/AC-068 with a real key. | full `verification-loop.md` |

## AC-ID coverage (hard gate — every AC → ≥1 task)

| AC-ID | Summary | Tasks | Note |
|---|---|---|---|
| AC-066 | Pick `.txt`/`.md`, main reads, translates, keeps structure, shows result | T1, T4, T5, T8 | MANUAL (real provider) |
| AC-067 | Unsupported format → `UNSUPPORTED_FORMAT`, no provider call, no crash | T1, T4, T5, T8 | |
| AC-068 | context=`it` glossary keywords not translated | T1, T3, T4 | MANUAL (real provider) |
| AC-069 | User-declared glossary persists + reapplies to later translations | T1, T2, T5, T7, T8 | |
| AC-070 | No consent → `CLOUD_CONSENT_REQUIRED`, no send, UI consent screen | T1, T2, T4, T8 | |
| AC-071 | Settings toggle → non-secret config field, legacy-safe read | T1, T2, T5, T7, T8 | |
| AC-072 | Renderer `..`/absolute/symlink path rejected → `INVALID_INPUT` | T1, T4, T5 | token model + `resolveLingoPath` |
| AC-073 | Save via native dialog / `.lingo` confinement; file re-readable | T1, T5, T8 | |
| AC-074 | Any doc error → `Result{ok:false}`, stable code, generic message | T1, T4, T5, T7, T8 | |
| AC-075 | No key in payload/state/log; outbound only allowlisted; `connect-src 'self'` | T4, T5, T9 | reuses adapters/origins, no CSP change |

## Risks / open questions

- **OQ-C1 (chunking)** — RESOLVED: paragraph-packed (A). Follow-up parsers for `.docx`/`.pdf` (mammoth / pdf-parse|pdfjs, local parse before provider per D3/D10) are out of the first stage; same contract, add a parser + extend `SUPPORTED_DOC_EXTS` later.
- **OQ-C2 (glossary storage)** — RESOLVED: dedicated `.lingo/glossary.json` (A) so it's shareable across A/B/C/D (IDEA-2) and keeps `config.json` for keys/settings.
- **OQ-C3 (save target/format)** — RESOLVED: native save dialog, same ext as source (A).
- **Clarifying Q1 (consent gate scope)** — RESOLVED: (a) gate the document flow now (matches AC-070) and build the flag+toggle as shared infra; the merged text/grammar flows are NOT gated in this epic (retrofit deferred to a follow-up to avoid touching already-accepted AC).
- **Provider adherence** — glossary "keep verbatim" and structure preservation are prompt-driven and provider-dependent; AC-066/AC-068 are `MANUAL` and best-effort per requirements.
- **Large documents** — many sequential chunks = many provider calls (latency/cost). `MAX_DOCUMENT_BYTES` caps input; streaming per-chunk progress is a possible later enhancement (IDEA-5), not in scope.

## Handoff summary for Dev

Implement T1→T9 in order. Contract-first (T1 shared) then main (T2–T5) then preload (T6) then renderer (T7–T8). Reuse — do not duplicate — `rotateOverKeys`, `providerRegistry`, `isModelAllowed`, `resolveLingoPath`, `readLingoJson/writeLingoJson`, and the `settings.store` model helpers. Keep glossary out of the public `TranslateRequest` (main assembles it). Renderer renders results as plain text only. Run the matching verification per task; full loop + manual invariant re-check at T9. OQ-C1/C2/C3 + Clarifying Q1 are RESOLVED (all recommended defaults, A/A/A/(a)) — implement T1/T2/T4/T8 accordingly.
