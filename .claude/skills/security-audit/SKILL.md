---
name: security-audit
description: "Security checklist for v9n8Lingo — the 8 Electron invariants: context isolation, preload allowlist, IPC validation, secret-in-main, path confinement, navigation+CSP, no SSRF, no eval."
---
# security-audit

Used by CR (mandatory) and QA (for AC touching IPC / preload / config file / networking / window creation). The **main process is the trust boundary; the renderer is untrusted.**

## Threat model

- **Renderer (Vue) is untrusted.** Anything in the bundle is inspectable; anything it sends over IPC can be forged — text, sizes, paths, URLs, flags.
- **Main is the trust boundary.** The API key, the config file, fs access, and network egress live there.
- **The network / filesystem are reachable only through main**, behind validated IPC.

## The 8 invariants (each is block-severity if broken)

### 1. Context isolation
- [ ] `BrowserWindow` webPreferences: `contextIsolation: true`, `sandbox: true`, `nodeIntegration: false`
- [ ] No `@electron/remote`; renderer has no Node globals

### 2. Preload allowlist
- [ ] `contextBridge.exposeInMainWorld` exposes only **named** methods (one per operation)
- [ ] `ipcRenderer` is NOT exposed; there is no generic `invoke(channel, ...args)` passthrough

### 3. IPC argument validation
- [ ] Every `ipcMain.handle` validates type/shape/range before use (type guard / schema)
- [ ] Oversized / malformed / unexpected payloads are rejected with an error `code`, not crashed on
- [ ] Unknown channels are not handled

### 4. Secret stays in main
- [ ] The API key is read from the config file **in main only**
- [ ] It never crosses IPC, never appears in the renderer bundle/DOM, never in logs
- [ ] `grep -rniE "api[_-]?key" src/renderer` finds no secret value
- [ ] The real config `.json` is gitignored and not committed

### 5. Path sanitization
- [ ] Any fs path derived from renderer input is resolved and confined to an allowed base dir
- [ ] `..`, absolute escapes, and symlink traversal are rejected

### 6. Navigation lockdown + CSP
- [ ] `will-navigate` / `setWindowOpenHandler` deny unexpected external origins
- [ ] App loads only local content; external links open in the OS browser, not in-app
- [ ] A strict `Content-Security-Policy` is present (no `unsafe-inline`/`unsafe-eval`; `connect-src` limited to the allowlisted translate host)

### 7. No SSRF
- [ ] Outbound requests happen only in main, only to an **allowlisted host/endpoint**
- [ ] No request target is supplied or influenced by the renderer

### 8. No dynamic code execution
- [ ] No `eval` / `new Function` / remote script loading
- [ ] No `v-html` / `innerHTML` with untrusted (user or API) content

## Additional checks

- [ ] Errors cross IPC as `{ ok: false, error: { code, message } }` — no stack trace, absolute path, or secret material
- [ ] No PII / secret logged
- [ ] Input length/range caps enforced (avoid unbounded requests)

## Output

Report findings via the `code-review` table format. Severity:
- **block** — any broken invariant (secret leak to renderer, unvalidated IPC arg, isolation/sandbox off, raw `ipcRenderer` exposed, path traversal, SSRF, `eval`/untrusted `v-html`, committed secret).
- **major** — missing input validation on a lower-risk channel, stack trace/path leaked across IPC, missing CSP on a secondary window.
- **minor** — over-logging of structured data, weak error `code` granularity.

## When in doubt

If a check isn't applicable in this PR (no networking/config change), note it `N/A` rather than skipping — keeps the audit auditable.
