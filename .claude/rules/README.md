# Project Rules

Single source of truth for conventions on **v9n8Lingo** — a local-first **Electron** desktop app (Vue 3 renderer, Node main, frontend-only, no backend server) for language learning / translation.

- **`src/main/`** — Node process, the trust boundary. IPC handlers → services → adapters. Holds the API key; does fs + network.
- **`src/preload/`** — contextBridge allowlist between renderer and main.
- **`src/renderer/`** — Vue 3 UI (untrusted). Views → composables/stores → preload bridge.
- **`src/shared/`** — types + IPC channel contracts shared main ↔ renderer.

These rules apply across the whole repo.

## Index

| File | Topic |
|------|-------|
| `contributing.md` | TL;DR entry — branch + commit + PR + review flow |
| `architecture.md` | Electron 3-process stack, layout, layering, trust boundary |
| `security.md` | **The 8 Electron invariants** (top priority) |
| `branch-strategy.md` | `main` + `<type>/<desc>`; release = electron-builder installer |
| `commit-convention.md` | Conventional Commits — English, imperative, one purpose per commit |
| `pull-request.md` | PR template, base branch (`main`), merge criteria |
| `review-process.md` | Review feedback flow, what to block on |
| `coding-guide.md` | KISS/DRY/SRP/YAGNI, TS, Vue + main layering, error handling |
| `verification-loop.md` | pnpm typecheck / lint / test / build before claiming done |
| `language-conventions.md` | Mirror the user (chat) / English (code+git) / UI copy |

## Precedence

If two rules overlap, the more specific file wins. `security.md` outranks convenience — never weaken an invariant to satisfy another rule.

> The repo is being scaffolded. Rules describe the **target** `src/` layout; paths not yet on disk are marked **new** where referenced.
