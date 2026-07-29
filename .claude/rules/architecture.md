# Architecture

The real stack and how the pieces fit. Read this before making non-trivial design decisions.

> The repo is being scaffolded — paths under `src/` described here are the **target layout** to create, not existing files. Mark anything not yet on disk as **new**.

## What this system is

**v9n8Lingo** — a **local-first Electron desktop app** for language learning / translation. There is **no backend server**. The app translates text using an API key the user provides (calling an external translation API, or another local method). No learning data is persisted to a database — the only local state is a small config file holding the API key.

```mermaid
flowchart LR
    User[User] --> R["renderer/ (Vue 3 UI)<br/>UNTRUSTED"]
    R -->|"contextBridge API<br/>(allowlisted IPC)"| P["preload/"]
    P -->|"ipcRenderer.invoke"| M["main/ (Node)<br/>TRUST BOUNDARY"]
    M --> FS[("fs / config .json")]
    M -. "translate (allowlisted host)" .-> Ext[(External translate API)]
```

## Techstack (locked)

| Layer | Technology |
|-------|------------|
| Shell | **Electron** (main + preload + renderer), built with **electron-vite** |
| Renderer (UI) | **Vue 3** (Composition API, `<script setup>`) / **TypeScript strict** / **Vite** / **Tailwind** + `useTheme()` composable / **lucide-vue-next** |
| Renderer state | **Pinia** stores; routing via **Vue Router** |
| Main (privileged) | **Node** — IPC handlers → services → adapters (fs, http). Holds the API key. |
| Preload | **contextBridge** — exposes an allowlisted, typed API to the renderer; no raw `ipcRenderer` |
| Shared | `src/shared/` — types + IPC channel names/contracts shared main ↔ renderer |
| Persistence | **None** for learning data. Only a local config `.json` (API key) read by main. |
| Package mgmt | **pnpm** |
| Packaging | **electron-builder** (installers) — see `branch-strategy.md` |

## Process model — main is the trust boundary

Electron's three processes map onto a classic trust boundary. Treat it exactly like an untrusted-client / trusted-server split:

| Process | Role | Trust |
|---------|------|-------|
| `renderer` | Vue UI. Anything it sends over IPC can be forged. | **UNTRUSTED** |
| `preload` | The only bridge. Exposes a fixed, allowlisted API via `contextBridge`. | Boundary |
| `main` | Node. Validates every IPC arg, holds secrets, does fs / network. | **TRUSTED** |

The renderer never touches Node, fs, the API key, or the network directly. It calls the preload API; main validates and performs the privileged work. See `security.md`.

## Layout

```
src/
├── main/
│   ├── ipc/            # ipcMain.handle registrations — validate args, call services
│   ├── services/       # business logic (translate, settings) — no Electron/IPC types
│   ├── adapters/       # external edges: http client, config-file reader
│   ├── config/         # api-key config file loader
│   └── index.ts        # app lifecycle, BrowserWindow, security hardening
├── preload/
│   └── index.ts        # contextBridge.exposeInMainWorld — allowlisted channels only
├── renderer/src/
│   ├── views/          # route-level screens
│   ├── components/     # shared presentational components
│   ├── composables/    # useX() — feature/UI logic (incl. useTheme)
│   ├── stores/         # Pinia stores (client state)
│   ├── lib/            # renderer-side helpers that call window.api (the preload bridge)
│   ├── router/         # Vue Router
│   └── App.vue
└── shared/
    ├── ipc.ts          # IPC channel names + request/response types
    └── types.ts        # domain types shared main ↔ renderer
```

## Layering rules

**Renderer**
- Business logic lives in **composables / stores**, never in components. Components render props + call composables.
- The renderer talks to main **only through the preload bridge** (`window.api.*`) — never `ipcRenderer` directly, never `fetch`/Node from the renderer.
- Styling via Tailwind + `useTheme()`; **no hardcoded hex** colors.

**Main**
- `ipc/` handlers validate/parse incoming args, then call a service. No business logic in the handler.
- `services/` hold the rules and are free of Electron / IPC types (testable in isolation).
- `adapters/` are the only place that touch the network or fs.

**IPC contract** — a channel name + its request/response types in `src/shared/` **is** the contract between renderer and main. Keep it typed and stable (see `skills/ipc-contract-design`).

## Non-negotiables

- **Security invariants** — the 8 Electron invariants in `security.md` hold for every window and every IPC channel. This is the top priority (`coding-guide.md` § Quality priorities).
- **Renderer is untrusted** — main validates every IPC argument (type, shape, range, path). Never trust a renderer-supplied path, URL, or flag.
- **Secrets stay in main** — the API key is read from a local config file by main and never crosses into the renderer bundle or DOM.
- **Errors** — main returns a structured result `{ ok: false, error: { code, message } }` over IPC; it never leaks stack traces or file-system paths to the renderer.
- **No hardcoded colors** — Tailwind tokens / `useTheme()` only.

## Dev / build / package

| Command | What |
|---------|------|
| `pnpm dev` | electron-vite dev (HMR for renderer + main) |
| `pnpm typecheck` | `vue-tsc` + main/preload tsc |
| `pnpm lint` | ESLint |
| `pnpm test` | Vitest |
| `pnpm build` | electron-vite production build |
| `pnpm package` | electron-builder → installers (the "release" step) |

See `verification-loop.md` for what to run before claiming done, and `branch-strategy.md` for the release/packaging flow.
