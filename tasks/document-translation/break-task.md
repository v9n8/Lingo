# Break-task — document-translation (Epic C)

> Source of truth: `requirements.md` (AC-066…AC-075) + `plan.md` (APPROVED). Resolved: OQ-C1=A, OQ-C2=A, OQ-C3=A, Clarifying Q1=(a).
> Verification gate per task (`verification-loop.md`); full loop at T9. Commit per task (Conventional Commits, no co-author, no push).

## Tasks

- [ ] **T1 — shared contract.** `ipc.ts`: channels, 4 error codes, `MAX_DOCUMENT_BYTES`, `SUPPORTED_DOC_EXTS`, request/response types, `SettingsData.consentCloud`, `Api` methods. `shared/glossary.ts` (context terms + guard). (ripple: `key-store.getMetadata` + `settings.test.ts` literal for compile) — Verify: `pnpm typecheck`
- [ ] **T2 — main/config.** `key-store`: `consentCloud` (legacy-safe) + `getConsent/setConsent`. `glossary-store.ts` (`.lingo/glossary.json`) get/add/remove. Unit tests. — Verify: `pnpm test`
- [ ] **T3 — main/adapters.** `TranslateCall.protectedTerms?`; enrich `buildTranslatePrompt`; prompt tests. — Verify: `pnpm test`
- [ ] **T4 — main/services.** `document-source.ts`, `chunk-document.ts`, `translate-document.ts`. Unit tests. — Verify: `pnpm test`
- [ ] **T5 — main/ipc.** `ipc/document.ts`, `ipc/glossary.ts`, extend `ipc/settings.ts` (+`set-consent`), register in `ipc/index.ts`. Handler tests. — Verify: `pnpm typecheck && pnpm test`
- [ ] **T6 — preload.** 7 named methods. — Verify: `pnpm typecheck`
- [ ] **T7 — renderer lib+store.** `lib/api.ts`; `settings.store` consent+glossary; `lib/copy.ts` (`COPY.document` + 4 `ERROR_TEXT`). — Verify: `pnpm typecheck && pnpm lint`
- [ ] **T8 — renderer view.** `DocumentView.vue` + `/document` route + nav; `use-document-translate.ts`; consent modal; glossary editor; Settings consent toggle; plain-text render. — Verify: `pnpm typecheck && pnpm lint && pnpm build`
- [ ] **T9 — verification.** Full loop + manual `pnpm dev` invariant re-check. — Verify: full loop

## AC coverage
AC-066 T1/T4/T5/T8 (MANUAL) · AC-067 T1/T4/T5/T8 · AC-068 T1/T3/T4 (MANUAL) · AC-069 T1/T2/T5/T7/T8 · AC-070 T1/T2/T4/T8 · AC-071 T1/T2/T5/T7/T8 · AC-072 T1/T4/T5 · AC-073 T1/T5/T8 · AC-074 T1/T4/T5/T7/T8 · AC-075 T4/T5/T9

## Notes / deviations
- (log here as they arise)
</content>
</invoke>
