# Verification Loop

**Iron Law:** never claim "done" / "tests pass" / "lint clean" / "build succeeds" without RUNNING the verification THIS TURN. Evidence before claims.

Run the parts that match what you changed. All commands use **pnpm** from the repo root.

## Full loop

```bash
pnpm typecheck    # vue-tsc (renderer) + tsc (main/preload) — 0 errors
pnpm lint         # ESLint — 0 errors
pnpm test         # Vitest
pnpm build        # electron-vite production build — required if you touched bundled code
pnpm package      # electron-builder — only when validating a release/installer
```

> If a script isn't wired yet (the repo is being scaffolded), run the underlying tool directly (`vue-tsc --noEmit`, `eslint .`, `vitest run`, `electron-vite build`) and note that the script needs adding.

## What matches what you changed

- **Renderer** (`src/renderer/`): `pnpm typecheck && pnpm lint && pnpm test` (+ `pnpm build` if the bundle is affected).
- **Main / preload** (`src/main/`, `src/preload/`): `pnpm typecheck && pnpm lint && pnpm test` — plus a manual smoke via `pnpm dev` for IPC/window/security changes.
- **Shared** (`src/shared/`): touches both sides — run the full loop.
- **Security-sensitive** (IPC, preload surface, window options, CSP, networking, config file): after the loop, **manually verify the invariants** (`security.md`) via `pnpm dev`.

## When you can claim

| Claim | Requires |
|-------|----------|
| "Type safe" | `pnpm typecheck`: 0 errors, this turn |
| "Lint clean" | `pnpm lint`: 0 errors, this turn |
| "Tests pass" | `pnpm test` exit 0, this turn |
| "Build succeeds" | `pnpm build` exit 0, this turn |
| "Packages" | `pnpm package` produces an installer, this turn |
| "Bug fixed" | A reproduction now passes (red→green verified) |
| "Secure" | Relevant `security.md` invariants manually re-checked this turn |

## Red flags — STOP

- "should pass", "probably fine", "seems to work"
- Claiming success before running the command
- Skipping a step because "the change is small"
- Claiming an IPC/preload/window change is safe without re-checking the invariants

## When it fails

1. Read the full failure output (not just the count).
2. Fix at the root cause — don't disable lint rules, loosen types, reach for `any`, or weaken a security option (`contextIsolation`, `sandbox`, CSP) to make it pass.
3. Re-run after the fix; never assume it worked.
