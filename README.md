# v9n8Lingo

Local-first **Electron** desktop app for language learning / translation. Frontend-only — **no backend server, no database**. It translates text using an API key you provide, kept in a local config file read only by the main process.

## Stack

Electron · Vue 3 (Composition API) · Vite · TypeScript strict · Pinia · Vue Router · Tailwind (`useTheme()`) · lucide-vue-next · built with **electron-vite** · pnpm.

## Processes (trust boundary)

| Process | Role | Trust |
|---|---|---|
| `src/renderer/` | Vue UI | **untrusted** |
| `src/preload/` | `contextBridge` allowlist (`window.api`) | boundary |
| `src/main/` | Node — validates IPC, holds the API key, does fs/network | **trusted** |
| `src/shared/` | IPC channel names + types (the contract) | — |

See [`.claude/rules/`](.claude/rules/) for the full conventions and the 8 Electron security invariants (`security.md`).

## Commands

```bash
pnpm install
pnpm dev          # run the app (electron-vite, HMR)
pnpm typecheck    # vue-tsc (renderer) + tsc (main/preload)
pnpm lint         # ESLint
pnpm test         # Vitest
pnpm build        # production build
pnpm package      # electron-builder → installer
```

## Configure the API key

Open **Settings** in the app and paste your key — it's written to `config.json` under the OS app-data dir (gitignored), read only by the main process, never exposed to the UI. Then wire your real provider in [`src/main/adapters/translate-api.ts`](src/main/adapters/translate-api.ts) (replace the placeholder endpoint; keep its origin in the allowlist).
