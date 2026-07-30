# Break-task — document-translation (Epic C)

> Source of truth: `requirements.md` (AC-066…AC-075) + `plan.md` (APPROVED). Resolved: OQ-C1=A, OQ-C2=A, OQ-C3=A, Clarifying Q1=(a).
> Verification gate per task (`verification-loop.md`); full loop at T9. Commit per task (Conventional Commits, no co-author, no push).

## Tasks

- [x] **T1 — shared contract.** DONE (d03ef00). Channels, 4 error codes, doc constants, request/response types, `SettingsData.consentCloud`, `Api`, `shared/glossary.ts`. Preload wiring folded in (see notes). Ripples: `key-store.getMetadata`/`defaultConfig`/legacy-parse + `settings.test`/`copy.ts` `ERROR_TEXT`. — `pnpm typecheck` green.
- [x] **T2 — main/config.** DONE (6149b6c). `getConsent/setConsent` + `.lingo/glossary.json` store. — `pnpm test` green (consent + glossary suites).
- [x] **T3 — main/adapters.** DONE (d3f6e47). `TranslateCall.protectedTerms?` + prompt enrichment (gated on `protectedTerms` defined → Epic A prompt unchanged) + prompt tests. — `pnpm test` green.
- [x] **T4 — main/services.** DONE (4b24766). `document-source`, `chunk-document`, `translate-document` + 23 unit tests. — `pnpm test` green.
- [x] **T5 — main/ipc.** DONE (bb3af0e). `ipc/document`, `ipc/glossary`, `settings:set-consent`, registered. Handler guard tests. — `pnpm typecheck && pnpm test` green.
- [x] **T6 — preload.** DONE — folded into T1 (contract surface must compile together). 7 named methods, no raw ipcRenderer.
- [x] **T7 — renderer lib+store.** DONE (d1658cd). `lib/api.ts` wrappers; store consent+glossary; `COPY.document`/`consent`/`glossaryEditor`. — `pnpm typecheck && pnpm lint` green.
- [x] **T8 — renderer view.** DONE (5543f33). `DocumentView.vue` + `/document` route + nav; `use-document-translate.ts`; consent modal; glossary editor; Settings consent toggle; `<pre>` plain-text render. — `pnpm typecheck && pnpm lint && pnpm build` green.
- [x] **T9 — verification.** DONE. Full loop green (typecheck/lint/142 tests/build). Security invariants 1-8 statically re-checked against the diff (main/index.ts untouched → window/CSP intact; preload named-only; no key in renderer/preload/shared; no fetch in doc code; save path basename-reduced; no v-html). `pnpm dev` GUI smoke + MANUAL AC-066/AC-068 need a display + real key → left MANUAL.

## AC coverage
AC-066 T1/T4/T5/T8 (MANUAL) · AC-067 T1/T4/T5/T8 · AC-068 T1/T3/T4 (MANUAL) · AC-069 T1/T2/T5/T7/T8 · AC-070 T1/T2/T4/T8 · AC-071 T1/T2/T5/T7/T8 · AC-072 T1/T4/T5 · AC-073 T1/T5/T8 · AC-074 T1/T4/T5/T7/T8 · AC-075 T4/T5/T9

## Notes / deviations
- **Preload folded into T1.** Adding the 7 methods to the `Api` interface forces the preload impl to compile; the preload allowlist is part of the same contract surface (channel + shared type + preload method), so it shipped in the T1 commit to keep every commit typecheck-clean. T6 is therefore a no-op marker.
- **Compile-forced ripples in T1.** `SettingsData.consentCloud` (required field) forced `key-store.getMetadata`/`defaultConfig`/legacy-parse, the `settings.test.ts` `ok` literal, and the 4 exhaustive `ERROR_TEXT` entries into the T1 commit. `getConsent/setConsent` (behavioural) stayed in T2.
- **Prompt change scoped to the document flow.** `buildTranslatePrompt`'s glossary + structure lines are gated on `protectedTerms !== undefined`; the accepted text (Epic A) and grammar flows pass no `protectedTerms`, so their prompt is byte-identical — no accepted AC touched (Clarifying Q1=(a) spirit).
- **Save-failure error code.** The plan minted no save-specific code; a save write failure maps to `DOC_READ_FAILED` (worded "đọc hoặc ghi tệp") to stay within the 4 minted codes while satisfying AC-074 (stable code, generic message). Save paths are main-owned via the native dialog, so failures are rare.
- **Consent gate scope.** Wired into the document flow only (AC-070); the flag + Settings toggle are shared infra. Text/grammar flows deliberately NOT retrofitted (Clarifying Q1=(a)).

## AC status (code vs MANUAL)
- Code-verified by unit tests/diff: AC-067, AC-069, AC-070, AC-071, AC-072, AC-073 (path/basename), AC-074, AC-075.
- MANUAL (need a display + real provider key): AC-066 (end-to-end pick→translate→structure), AC-068 (provider actually keeps glossary terms). Both are prompt/provider-dependent and marked MANUAL in requirements.
</content>
</invoke>
