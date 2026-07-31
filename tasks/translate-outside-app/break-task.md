# Break-task — translate-outside-app (Epic H)

> Source of truth: `plan.md` (T1…T9). AC-084…AC-089.
> v1 scope: `SelectionSource` port + clipboard adapter. Native adapter (auto-Cmd+C,
> Accessibility permission, clipboard restore) is a documented follow-up — NOT built here.

## Tasks

- [x] **T1** — Shared contract: error codes, `SettingsData` fields, `IPC` channels (incl. popup),
  `Api` methods, `PopupState`/`PopupApi`, `DEFAULT_SELECTION_SHORTCUT`, `isKnownLanguage`.
  Files: `src/shared/ipc.ts`, `src/shared/types.ts`. Verify: `typecheck && lint`.
- [x] **T2** — `config/key-store`: persist `selectionShortcut`/`selectionFrom`/`selectionTo`
  (legacy-safe) + getters/setters + `getPreferredModel` + projection. Files: `key-store.ts` (+test).
  Verify: `test`.
- [x] **T3** — `SelectionSource` port + clipboard adapter (v1) + tests.
  Files: `services/selection/*.ts` (+test). Verify: `test`.
- [x] **T4** — `quick-translate` service: permission→capture→NO_SELECTION→consent→translate→restore,
  injectable + tests. Files: `services/quick-translate.ts` (+test). Verify: `test`.
- [x] **T5** — `main/shortcut.ts` register/validate/reregister + `will-quit` unregister.
  Files: `main/shortcut.ts`, `index.ts`. Verify: `typecheck && test`.
- [x] **T6** — Settings IPC handlers (set-shortcut, set-selection-langs) + validation + tests.
  Files: `ipc/settings.ts`, `services/settings.ts` (+test). Verify: `test`.
- [x] **T7** — `harden(win)` refactor (`main/window.ts`) + `popup-window.ts` + `preload/popup.ts` +
  popup renderer entry + vite/preload config. Files: `index.ts`, `main/window.ts`,
  `main/popup-window.ts`, `preload/popup.ts`, `renderer/popup/*`, `renderer/popup.html`,
  `electron.vite.config.ts`, `env.d.ts`. Verify: `typecheck && build`.
- [x] **T8** — Settings UI section + copy for the two new codes.
  Files: `views/SettingsView.vue`, `stores/settings.store.ts`, `lib/api.ts`, `preload/index.ts`,
  `lib/copy.ts`. Verify: `typecheck && lint && build`.
- [ ] **T9** — MANUAL / deferred. macOS E2E with a real key + display: copy → shortcut → popup near
  cursor; empty clipboard → NO_SELECTION; window-hardening re-check. **Cannot run in this
  environment (no macOS display + no real API key).** Left for the user.

## Deferred to the native-adapter follow-up (tracked, not built)
- AC-084 auto-synthesize-Cmd+C portion.
- AC-088 live Accessibility-permission flow (`systemPreferences.isTrustedAccessibilityClient`).
- NFR-H8 real clipboard-restore (v1 clipboard adapter = no-op restore).
Same `SelectionSource` port → no flow/security rewrite when it lands.

## Plan deviations (all green, documented)
- **T1+T2 landed as one commit.** The `SettingsData` contract and its key-store
  realization (plus the forced `preload` allowlist methods, `copy.ts` exhaustive
  `ErrorCode` map, and `settings.test` fixture) are inseparable for a green whole-repo
  typecheck, so they ship together as the foundation commit.
- **`harden(win)` refactor + `popup-window.ts` moved into T5** (from the plan's T7 label)
  so the shortcut trigger has a real popup to drive and every commit builds. T7 then
  carries the multi-entry parts (popup preload + renderer entry + vite config) where
  `pnpm build` is the gate — exactly as the plan intended for the build-config change.
- **Added a `MAX_TRANSLATE_TEXT` guard in quick-translate**: the shortcut flow bypasses
  the `translate:run` IPC guard, so the size cap is re-applied before egress (invariant 3).

## Verification (final full loop, this turn)
- `pnpm typecheck` exit 0 · `pnpm lint` exit 0 · `pnpm test` exit 0 (27 files, 202 tests)
  · `pnpm build` exit 0.
- `pnpm dev` smoke NOT run — no macOS display + no real API key in this environment (folds
  into T9 MANUAL). Popup invariants re-checked statically instead (below).

## Security invariants (popup window + egress) — re-checked statically (T7; pnpm dev deferred to T9)
- Popup uses `hardenedWebPreferences` (contextIsolation/sandbox on, nodeIntegration off) via the
  shared `window.ts` helper; own `preload/popup.ts` exposing ONLY `popupApi` (no `window.api`).
- Per-window navigation lockdown replicated via `harden(win)`; session CSP inherited (no CSP change).
- Egress only via existing translate service (host allowlist, key in main, consent gate).
