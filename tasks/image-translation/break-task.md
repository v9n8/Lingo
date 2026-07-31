# Break-task — image-translation (Epic B — Dịch ảnh)

> Source of truth: `requirements.md` (AC-076…AC-083) + `plan.md` (READY-FOR-DEV). OQ-B1..B4 resolved in the plan.
> Verification gate per task (`verification-loop.md`); full loop before handoff. Commit per task (Conventional Commits, no co-author, no push).

## Tasks

- [ ] **T1 — shared contract.** `SUPPORTED_IMAGE_EXTS`, `MAX_IMAGE_BYTES`, `MAX_IMAGE_BATCH`; error codes `IMAGE_TRANSLATE_FAILED`/`UNSUPPORTED_IMAGE_FORMAT`; types `ImageBBox`/`ImageTextRegion`/`ImageTranslateRequest`/`ImageTranslateData`; `IPC.imageTranslate`; `Api.translateImage`. Compile-forced ripples: preload wiring, `lib/api.ts`, `ERROR_TEXT`. — Verify `pnpm typecheck && pnpm lint`.
- [ ] **T2 — detect-image-format service.** Magic-byte sniff `detectImageFormat(bytes) → 'png'|'jpeg'|'webp'|null` + unit tests. — Verify `pnpm test`.
- [ ] **T3 — adapter multimodal.** `translateImage` on `TranslationProvider` interface; `buildImageTranslatePrompt` + `parseImageReply` (nullable bbox); implement in gemini/claude/openai (inline_data/image/image_url, same endpoints, no new host) + prompt/parse tests. — Verify `pnpm typecheck && pnpm test`.
- [ ] **T4 — translate-image service.** `runImageTranslation` (consent → format sniff → model gate → rotation → error map) + production wiring + unit tests. — Verify `pnpm test`.
- [ ] **T5 — ipc handler.** `isImageTranslateRequest` guard + `registerImageIpc`, register in `ipc/index.ts` + guard tests. — Verify `pnpm typecheck && pnpm test`.
- [ ] **T6 — preload.** Expose `translateImage` (folded into T1 — contract surface compiles together). — Verify `pnpm typecheck`.
- [ ] **T7 — renderer composable.** `use-image-translate.ts` (batch add/dedupe, File→Uint8Array, sequential loop, per-image status, needsConsent) + tests. — Verify `pnpm test`.
- [ ] **T8 — renderer view + overlay.** `ImageView.vue`, `ImageOverlay.vue` (positioned box or list fallback, hover tooltip, plain text), route, nav, copy. — Verify `pnpm typecheck && pnpm lint && pnpm build`.
- [ ] **T9 — MANUAL E2E.** Real key: multimodal call, host allowlist, consent gate. CANNOT run here (no key + no display) → deferred MANUAL.

## AC coverage
AC-076 T7/T8 · AC-077 T3/T9(MANUAL) · AC-078 T8 · AC-079 T3/T8 · AC-080 T4/T7 · AC-081 T2/T4/T5 · AC-082 T4/T5 · AC-083 T4/T5/T7

## Notes / deviations
(to be filled as tasks complete)
