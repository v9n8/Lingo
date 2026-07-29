---
name: architecture-design
description: "TL skill — design high-level structure (process boundaries main/preload/renderer, module layout, data flow) for a feature within v9n8Lingo's Electron stack."
---
# architecture-design

Used by TL during `plan.md`.

## Stack constraints

- Electron (main + preload + renderer), built with electron-vite; pnpm; TS strict
- Renderer: Vue 3 (Composition API) / Vite / Tailwind + `useTheme()` / Pinia / Vue Router / lucide-vue-next
- Main: Node — IPC handlers → services → adapters; holds the API key; does fs + network
- No backend server, **no database** (only a local config `.json` for the API key)
- **The 8 security invariants (`security.md`) are non-negotiable**

## Layout

```
src/
├── main/
│   ├── ipc/          ← validate args, call a service
│   ├── services/     ← business rules; no Electron/IPC types
│   ├── adapters/     ← the ONLY place touching network / fs
│   └── config/       ← api-key config loader
├── preload/          ← contextBridge allowlist (named methods only)
├── renderer/src/
│   ├── views/        ← route screens (no business logic)
│   ├── components/    ← shared presentational
│   ├── composables/  ← useX() feature/UI logic
│   ├── stores/       ← Pinia
│   └── lib/          ← helpers that call window.api
└── shared/           ← IPC channel names + shared types
```

**Hard rules:**
- Renderer talks to main **only** via the preload bridge (`window.api.*`) — never `fetch`/`ipcRenderer`/Node in the renderer.
- Main IPC handlers hold no business rules; services hold no Electron/IPC types; only adapters touch fs/network.
- Business logic lives in composables/stores (renderer) and services (main), never in components or IPC handlers.

## Guardrails (must hold for every new window / IPC channel)

The 8 invariants from `security.md`: context isolation + sandbox on; preload allowlist; validate every IPC arg in main; secret stays in main; confine fs paths; navigation lockdown + CSP; no SSRF; no dynamic code exec.

## Module-boundary decisions to make

For each feature, the plan must answer:

1. **New IPC channel vs extend an existing one?** Name it in `src/shared/ipc.ts`.
2. **What's the request/response contract?** (see `ipc-contract-design`)
3. **Where does the privileged work live?** Which main service + adapter; is a new outbound host involved (allowlist it)?
4. **What does the preload expose?** One named method per operation — never a generic `invoke`.
5. **Renderer shape?** View + composable + (optional) Pinia store; what state is client-only.
6. **Config/secret?** Does it read/write the config file? Keep the key in main.
7. **Any persistence?** Default no. If a requirement truly needs it, decide the storage (local file) explicitly and note the security implications.

## Trade-off framing

```
## Option A: <name>
- Pros / Cons
## Option B: <name>
- Pros / Cons
## Recommendation
<choice + 1-line rationale>
```

Ask the user via `AskUserQuestion` only if the trade-off is non-obvious.
