---
name: debugging
description: "Debugging workflow — reproduce, isolate, hypothesize, verify. For v9n8Lingo's Electron processes (Vue renderer, Node main, preload/IPC)."
---
# debugging

Used by Dev when something doesn't work.

## Workflow

1. **Reproduce** — exact steps, exact state (which view, which IPC channel, what input). Write them down.
2. **Capture state** — renderer devtools console + the IPC round-trip; main-process stdout/logs; the request payload and the result envelope.
3. **Form ONE hypothesis** — based on evidence, not gut feel.
4. **Test it cheaply** — a focused log, `pnpm test -- -t <name>`, a manual `pnpm dev` click-through.
5. **Verify or discard.** If wrong, form the next hypothesis.
6. **Fix the cause**, not the symptom.
7. **Add a test** that would have caught it.

## Anti-patterns

❌ Random changes hoping it works.
❌ Reading the whole codebase before forming a hypothesis.
❌ Silencing an error (`catch {}`, `if (!x) return`) without understanding why `x` is empty.
❌ Removing failing tests instead of understanding them.
❌ **Disabling a security option** (`contextIsolation`, `sandbox`, CSP) to make a bug go away — that's hiding a design problem.

## v9n8Lingo traps

### `window.api` is undefined in the renderer
- Symptom: `window.api.translate is not a function`.
- Check: the preload path in `webPreferences.preload` is correct; `contextBridge.exposeInMainWorld('api', …)` ran; `contextIsolation` is on (with it off, the bridge shape differs). Restart `pnpm dev` after preload changes.

### IPC call hangs or rejects
- Symptom: `window.api.translate()` never resolves or throws.
- Check: `ipcMain.handle` is registered for that exact channel name (from `src/shared/ipc.ts`, not a stray literal); the handler returns the `Result` envelope instead of throwing.

### "INVALID_INPUT" for valid-looking input
- Symptom: main rejects a request that looks fine.
- Check: the type guard's exact conditions (length caps, field names). The renderer request shape must match the shared type.

### Secret leaking / MISSING_API_KEY
- Symptom: key missing, or (worse) key visible in the renderer.
- Check: the config file path + that `loadApiKey()` runs in **main**; the key is never sent over IPC or referenced in renderer code. If it's visible in the renderer, that's a **block-severity** bug.

### Outbound request blocked / wrong host
- Symptom: translate call fails or hits an unexpected URL.
- Check: the adapter targets the **allowlisted host**; the CSP `connect-src` includes it; the URL isn't derived from renderer input (SSRF).

### Navigation / external link opens in-app
- Symptom: clicking a link replaces the app window.
- Check: `setWindowOpenHandler` denies + `shell.openExternal`; `will-navigate` blocks non-local URLs.

### Theme colors wrong in dark mode
- Symptom: a color doesn't flip with the theme.
- Check: it's a hardcoded hex instead of a Tailwind token / `useTheme()` value.

### Layering leak
- Symptom: logic behaves oddly or a network/fs call runs in the wrong place.
- Check: network/fs only in `adapters/`; rules only in `services/`; IPC handlers only validate + delegate. A bug "in the handler" is often logic that leaked out of a service.

## Tool kit

- Renderer: devtools (console + the values coming back from `window.api.*`).
- Main: log to stdout in `pnpm dev`; a focused `console.error` in the handler/service (never log the key).
- `pnpm test -- -t <name>` — run one test.
- `grep -rn "pattern" src/` — find call sites. `git log -p <file>` — when did this change?

## When stuck > 30 min

Stop and ask:
1. What's the simplest version that works? Strip until it does.
2. Diff against the last known-good commit.
3. Spawn `explore` to map the affected process fresh.
4. Surface in chat with: repro + hypotheses tried + current state.

Never silently keep flailing — escalate.
