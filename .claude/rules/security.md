# Security Baseline

v9n8Lingo is an Electron desktop app. The **renderer is untrusted**; the **main process is the trust boundary**. All security work reduces to keeping that boundary intact.

```mermaid
flowchart LR
    R["renderer/ (Vue)<br/>untrusted"] -->|"allowlisted contextBridge API"| P["preload/"]
    P -->|"validated IPC"| M["main/ (Node)<br/>trust boundary"]
    M --> FS[("fs / config .json")]
    M -. "allowlisted host only" .-> Ext[(External translate API)]
```

## The 8 Electron invariants (non-negotiable)

Every window and every IPC channel MUST satisfy all eight.

1. **Context isolation on.** `BrowserWindow` uses `contextIsolation: true`, `sandbox: true`, `nodeIntegration: false`. The renderer gets no Node globals.
2. **Preload allowlist.** The preload exposes only a **fixed, named** API via `contextBridge.exposeInMainWorld`. Never expose `ipcRenderer` (or `ipcRenderer.send`/`.on` bound to arbitrary channels) to the renderer. One function per allowed operation.
3. **Validate every IPC argument in main.** Treat every `ipcMain.handle` payload as hostile: check type, shape, and range before use. Reject unknown channels. Never `eval`/spawn/read a path straight from a renderer-supplied value.
4. **Secrets stay in main.** The API key is read from the local config `.json` **by main only**. It never crosses IPC into the renderer, never lands in the renderer bundle, never appears in the DOM or logs. (`safeStorage` is available as a hardening option; the current design keeps the key in a gitignored config file.)
5. **Path sanitization.** Any filesystem path derived from renderer input is resolved and confined to an allowed base directory (reject `..`, absolute escapes, symlink traversal). Main decides which paths are legal, not the renderer.
6. **Navigation lockdown + CSP.** Block unexpected navigation and new windows: handle `will-navigate` / `setWindowOpenHandler` to deny external origins; load only local app content. Ship a strict `Content-Security-Policy` (no `unsafe-inline`/`unsafe-eval`; restrict `connect-src` to the allowlisted translate host).
7. **No SSRF.** Outbound network requests happen only in main, only to an **allowlisted host/endpoint**. Never fetch a URL supplied or influenced by the renderer.
8. **No dynamic code execution.** No `eval`, `new Function`, or loading remote scripts. In Vue, no `v-html` with untrusted content; no `innerHTML` from user/API data without sanitization.

## Absolute prohibitions

- ❌ Reading real secret files: `.env`, config files that hold the real API key, `*.pem`/`*.key`, credentials. (Public `*.example` templates are fine.)
- ❌ Printing, logging, or pretending to know a secret value.
- ❌ Hardcoding the API key (or any secret) in code — read it from the config file in main (use a placeholder like `{{TRANSLATE_API_KEY}}` when documenting).
- ❌ Passing the API key over IPC to the renderer, or referencing it in renderer code.
- ❌ Committing the config file that holds the real key — it must be gitignored.
- ❌ Enabling `nodeIntegration` or disabling `contextIsolation`/`sandbox` "to make something work".
- ❌ Exposing raw `ipcRenderer` or a generic `invoke(channel, ...args)` through the preload bridge.

## Trust boundary rules

- The renderer is **untrusted** — anything it sends over IPC can be forged (paths, URLs, flags, text length).
- Main verifies/validates the request, enforces the invariants, then does the privileged work (fs, network, secret use).
- Never trust a renderer-supplied path, URL, host, or size limit — re-check in main.

## Input validation & data exposure

- Validate all IPC input (types, ranges, required fields, path safety) before it reaches a service or the filesystem/network.
- Main returns the structured error envelope `{ ok: false, error: { code, message } }` — **generic**, no stack traces, no absolute paths, no secret material.
- Don't log the API key, request/response bodies that may contain it, or full user text if it's sensitive.

## When touching IPC / preload / the config file / networking / window creation

Treat it as high-risk. Before finishing, re-check: context isolation + sandbox still on, the preload surface is still a fixed allowlist, every new IPC arg is validated, no secret can reach the renderer, outbound requests still hit only the allowlisted host, and the CSP/navigation guards still hold. See `coding-guide.md` for error-handling rules.
