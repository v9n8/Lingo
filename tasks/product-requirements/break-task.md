# Break-task — product-requirements (MVP P0)

Implements `plan.md` §9 (T1–T12). Scope: Epic A/E/F + Epic G + AC-030.
Branch: `feature/multi-provider-translate`.

## Status legend
`todo` · `in_progress` · `done`

## Tasks

| # | Task | AC | Status | Commit |
|---|------|----|--------|--------|
| T1 | Shared: provider/context/tone constants + guards (`src/shared/providers.ts`) | AC-004 | todo | |
| T2 | Shared: extend `ipc.ts` (TranslateRequest/Data, SettingsData, error codes, channels, Api) | AC-001,003,005,009 | todo | |
| T3 | Key-store: multi-provider `config.json` (`src/main/config/key-store.ts`; delete `api-key.ts`) | AC-005,010 | todo | |
| T4 | Provider adapters: types/origins/prompt/gemini/claude/openai/registry | AC-002,030 | todo | |
| T5 | Settings service rewrite (metadata + add/remove/set-active) | AC-005,009,010 | todo | |
| T6 | Translate service rewrite (rotation + auto-remove, D4) | AC-006,007,008,009 | todo | |
| T7 | IPC handlers: validate context/tone + provider/index/key | AC-001,003,005 | todo | |
| T8 | Preload allowlist: new `Api` methods | inv.2 | todo | |
| T9 | Security: `ALLOWED_ORIGINS` wired into CSP builder (Q5) | AC-030 | todo | |
| T10 | Renderer bridge + settings store | AC-005,009 | todo | |
| T11 | Renderer UI: selectors + detected-lang; multi-provider key UI; error text | AC-001,003,004,005,009 | todo | |
| T12 | Unit tests (Vitest) with fake adapter/key-store | AC-002…010 | todo | |

## Verification log
(baseline before work: typecheck/lint/test green.)

## Notes
- Provider endpoints/model IDs must be verified vs live docs during T4 (plan §11).
- AC-002 (tone quality) is inherently MANUAL — needs a real key.
