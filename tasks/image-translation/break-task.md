# Break-task — image-translation (Epic B — Dịch ảnh)

> Source of truth: `requirements.md` (AC-076…AC-083) + `plan.md` (READY-FOR-DEV). OQ-B1..B4 resolved in the plan.
> Verification gate per task (`verification-loop.md`); full loop before handoff. Commit per task (Conventional Commits, no co-author, no push).

## Tasks

- [x] **T1 — shared contract.** DONE. `SUPPORTED_IMAGE_EXTS`, `MAX_IMAGE_BYTES`, `MAX_IMAGE_BATCH`; error codes `IMAGE_TRANSLATE_FAILED`/`UNSUPPORTED_IMAGE_FORMAT`; types; `IPC.imageTranslate`; `Api.translateImage`. Compile-forced ripples folded in: preload wiring, `lib/api.ts`, `ERROR_TEXT`. — `pnpm typecheck && pnpm lint` green.
- [x] **T2 — detect-image-format service.** DONE. Magic-byte sniff `detectImageFormat` (png/jpeg/webp/null) + `mimeForFormat` + 5 unit tests. — `pnpm test` green.
- [x] **T3 — adapter multimodal.** DONE. `translateImage` on `TranslationProvider`; `buildImageTranslatePrompt` + `parseImageReply` (nullable/out-of-range bbox → null); gemini `inline_data` / claude `image` / openai `image_url`, same endpoints, no new host. Prompt/parse tests + provider-fake stubs. — `pnpm typecheck && pnpm test` green.
- [x] **T4 — translate-image service.** DONE. `runImageTranslation` (consent → size → format → model → rotation → error map) + prod wiring + 11 unit tests. — `pnpm test` green.
- [x] **T5 — ipc handler.** DONE. `isImageTranslateRequest` guard + `registerImageIpc` registered; ext-not-allowlisted → UNSUPPORTED_IMAGE_FORMAT moved to service (AC-081 code fidelity). Guard tests. — `pnpm typecheck && pnpm test` green.
- [x] **T6 — preload.** DONE — folded into T1 (contract surface compiles together). `translateImage` named method, no raw ipcRenderer.
- [x] **T7 — renderer composable.** DONE. `use-image-translate.ts` (ext-filter/dedupe/soft-cap add, File→Uint8Array via `arrayBuffer()`, sequential loop writing each result as it lands, per-image status, `needsConsent`) + 7 tests (sequential concurrency, error isolation, consent stop, re-run skip). — `pnpm typecheck && pnpm lint && pnpm test` green.
- [x] **T8 — renderer view + overlay.** DONE. `ImageView.vue` (drop zone + picker + per-image status list + consent modal + provider/model form), `ImageOverlay.vue` (positioned box when bbox valid, else source→translation list; hover reveals source; plain text only), `/image` route, App nav entry, `COPY.image`. — `pnpm typecheck && pnpm lint && pnpm build` green.
- [ ] **T9 — MANUAL E2E.** DEFERRED — requires a real provider key AND a display; CANNOT run in this environment. Covers AC-077 (multimodal 1-call OCR+translate, egress only to ALLOWED_ORIGINS, real bbox quality). Static security re-check done (see notes).

## AC coverage
AC-076 T7/T8 · AC-077 T3/T9(MANUAL) · AC-078 T8 (overlay+list hover source) · AC-079 T3/T8 (JSON.parse + plain-text render) · AC-080 T4/T7 · AC-081 T2/T4/T5 · AC-082 T4/T5 · AC-083 T4/T5/T7

## Verification (final loop, this turn)
`pnpm typecheck` 0 errors · `pnpm lint` 0 errors · `pnpm test` 175/175 pass (24 files) · `pnpm build` OK (ImageView chunk emitted).
Security static re-check on the diff: main/index.ts + origins.ts untouched (window/CSP/host allowlist intact); no fetch/ipcRenderer/Node/v-html in renderer image code; main never writes the image to disk; parser is JSON.parse (no eval); no key field in the image contract.

## Notes / deviations
- **T6 preload folded into T1.** The `Api.translateImage` type forces the preload impl + `lib/api.ts` wrapper to compile together (contract surface), so they shipped in the T1 commit — keeps every commit typecheck-clean. T6 is a no-op marker.
- **AC-081 ext-membership moved to the service, not the IPC guard.** An ext outside `SUPPORTED_IMAGE_EXTS` must return `UNSUPPORTED_IMAGE_FORMAT` (AC-081), but the shape guard can only return `INVALID_INPUT`. So the guard checks ext is a non-empty string (shape) and the service maps `ext ∉ allowlist OR magic-bytes null → UNSUPPORTED_IMAGE_FORMAT`. Faithful to the plan's "ext ∈ allowlist AND detectImageFormat !== null → else UNSUPPORTED_IMAGE_FORMAT".
- **Size guard in both guard and service.** `MAX_IMAGE_BYTES` is enforced in `isImageTranslateRequest` (→ INVALID_INPUT via handler) and re-checked in the service for direct-call robustness (AC-082 covered at both layers).
- **Provider fakes updated (test ripple of T3).** Extending `TranslationProvider` with `translateImage` made the existing translate/grammar/document test fakes incomplete; added no-op stubs in a separate `test(main)` commit.
- **Gemini `inline_data` / OpenAI `image_url` / Claude `image` shapes are UNVERIFIED without a live key** (same caveat as the existing openai.ts note). They ride the SAME endpoints/hosts already allowlisted — no SSRF/CSP regression — but the exact multimodal body field names are confirmed only at T9. Isolated per-adapter for a one-line fix if needed.
- **AC-078 automated-test limit.** The test env is `environment: 'node'` (no DOM / `@vue/test-utils`), so the hover→tooltip is verified by CODE-REVIEW of `ImageOverlay.vue` (source text rendered as plain text in a `group-hover` element, both overlay and list modes) + manual `pnpm dev`, matching the plan's T8 verify column (build + dev manual). No DOM component-test infra was added (out of scope / YAGNI).

## AC status (code vs MANUAL)
- Code-verified by unit tests/diff this turn: AC-076 (sequential loop), AC-079 (parser + plain-text template), AC-080 (per-image error isolation), AC-081 (ext + magic-byte gate), AC-082 (size/empty guard), AC-083 (consent gate + UI stop).
- CODE-REVIEW + manual dev: AC-078 (hover tooltip — no DOM test env), AC-079 template render.
- MANUAL (need a real key + display): AC-077 (multimodal call, host allowlist at runtime, bbox quality) → T9 deferred.
