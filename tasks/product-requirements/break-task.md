# Break-task — product-requirements (MVP P0)

Implements `plan.md` §9 (T1–T12). Scope: Epic A/E/F + Epic G + AC-030.
Branch: `feature/multi-provider-translate`.

## Status legend
`todo` · `in_progress` · `done`

## Tasks

| # | Task | AC | Status | Commit |
|---|------|----|--------|--------|
| T1 | Shared: provider/context/tone constants + guards (`src/shared/providers.ts`) | AC-004 | done | feat(shared): add provider/context/tone constants |
| T2 | Shared: extend `ipc.ts` (TranslateRequest/Data, SettingsData, error codes, channels, Api) | AC-001,003,005,009 | done | feat(shared): extend IPC contract |
| T3 | Key-store: multi-provider `config.json` (`src/main/config/key-store.ts`; delete `api-key.ts`) | AC-005,010 | done | feat(main): replace single-key config |
| T4 | Provider adapters: types/origins/prompt/gemini/claude/openai/registry | AC-002,030 | done | feat(main): add per-provider translate adapters |
| T5 | Settings service rewrite (metadata + add/remove/set-active) | AC-005,009,010 | done | feat(main): rewrite settings service |
| T6 | Translate service rewrite (rotation + auto-remove, D4) | AC-006,007,008,009 | done | feat(main): add key rotation and auto-remove |
| T7 | IPC handlers: validate context/tone + provider/index/key | AC-001,003,005 | done | feat(ipc): validate context/tone and provider args |
| T8 | Preload allowlist: new `Api` methods | inv.2 | done | feat(preload): expose multi-provider methods |
| T9 | Security: CSP `connect-src 'self'` + ALLOWED_ORIGINS decision (Q5) | AC-030 | done | docs(security): document connect-src decision |
| T10 | Renderer bridge + settings store | AC-005,009 | done | feat(renderer): wire bridge and settings store |
| T11 | Renderer UI: selectors + detected-lang; multi-provider key UI; error text | AC-001,003,004,005,009 | done | feat(renderer): add selectors, detected lang, key UI |
| T12 | Unit tests (Vitest) with fake adapter/key-store | AC-002…010 | done | test: cover contract/rotation/adapters/IPC |

## Verification log
- Baseline (pre-work): typecheck/lint/test green.
- Final (this turn, whole branch): `pnpm typecheck` 0 errors; `pnpm lint` 0 errors;
  `pnpm test` 32 passed (7 files); `pnpm build` succeeded (main+preload+renderer).
- Security re-check (T4/T7/T8/T9): contextIsolation/sandbox/nodeIntegration intact;
  renderer `connect-src 'self'`; preload = fixed named methods, no raw ipcRenderer/
  generic invoke; no key-handling code or key values in the built renderer/preload
  bundles; no key logging in main. All 8 invariants hold.

## Commit-granularity note
T2 is a breaking shared-contract change; because `pnpm typecheck` runs the node and
web bundles together, the tree only typechecks cleanly once every consumer (T3–T11)
is migrated. Per-task commits are recorded in plan order for reviewability; the
migration is verified green as one coherent unit at the final branch state (above).

## Notes / MANUAL follow-ups for QA
- **Provider request contracts (T4):** the Claude adapter (endpoint, `anthropic-version`,
  model `claude-opus-4-8`, response shape) was grounded against the current claude-api
  reference. The **Gemini and OpenAI** adapters use their well-established stable REST
  contracts, but the **model IDs** (`gemini-2.0-flash`, `gpt-4o-mini`) and exact request/
  response field shapes were NOT verifiable against live docs in this environment —
  reconfirm them against current provider docs + a real key. Isolated as named constants
  at the top of each adapter.
- AC-002 (tone/quality) and the happy-path of AC-001/007 against a real provider are
  inherently MANUAL — need a real API key per provider.
