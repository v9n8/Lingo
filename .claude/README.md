# `.claude/` — Project Configuration

Claude Code configuration for **v9n8Lingo** — a local-first **Electron** desktop app (Vue 3 renderer, Node main, frontend-only, no backend server) for language learning / translation.

## Structure

```
.claude/
├── README.md              # This file
├── settings.local.json    # Per-user config (gitignored) — hooks + secret-deny + MCP allows
├── mcp.json               # MCP servers (codegraph)
│
├── rules/                 # Single source of truth — conventions & policies
│   ├── contributing.md        # TL;DR — branch + commit + PR + review
│   ├── architecture.md        # Electron 3-process stack, layout, layering, trust boundary
│   ├── security.md            # THE 8 Electron invariants (top priority)
│   ├── branch-strategy.md     # main + <type>/<desc>; release = electron-builder installer
│   ├── commit-convention.md   # Conventional Commits, English
│   ├── pull-request.md        # PR template, base branch (main), merge criteria
│   ├── review-process.md      # Review feedback flow
│   ├── coding-guide.md        # KISS/DRY/SRP/YAGNI, TS, Vue + main layering, errors
│   ├── verification-loop.md   # pnpm typecheck / lint / test / build before done
│   └── language-conventions.md# chat (mirror) / EN (code+git) / UI copy
│
├── agents/                # Personas spawned via the Task tool
│   ├── ba/AGENT.md            # Business Analyst — requirements + AC
│   ├── tl/AGENT.md            # Tech Lead — design + plan
│   ├── dev/AGENT.md           # Developer — implement
│   ├── qa/AGENT.md            # QA — verify AC
│   ├── cr/AGENT.md            # Code Reviewer — final gate
│   └── explore/AGENT.md       # Read-only investigator (helper)
│
├── commands/              # Slash commands
│   ├── ba.md · tl.md · dev.md · qa.md · cr.md   # BA→CR pipeline entry points
│   ├── pr-prep.md             # /pr-prep — pre-PR checklist (read-only)
│   ├── branch.md              # /branch — create <type>/<desc> branch
│   ├── commit.md              # /commit — Conventional Commit draft
│   ├── pr.md                  # /pr — draft PR into main
│   └── review-comment.md      # /review-comment — "Addressed. <url>" reply
│
├── skills/                # Reusable instructions, invoked by agents
│   ├── task-artifacts/ · task-planner/ · requirements-analysis/
│   ├── architecture-design/ · solution-design/ · ipc-contract-design/
│   ├── code-review/ · security-audit/
│   ├── renderer-coder/ · main-process-coder/ · unit-testing/ · debugging/
│
└── hooks/                 # Lifecycle scripts wired in settings.local.json
    ├── README.md
    ├── block-secrets.sh       # PreToolUse — deny reads of .env / keys / creds
    └── stop-summary.sh        # Stop — report uncommitted work + branch + missing artifacts
```

## How it's used

- **Rules are the single source of truth** for agents. `security.md` outranks convenience — never weaken an invariant.
- The repo-native commands (`branch`, `commit`, `pr`, `review-comment`) are the authoritative git/PR helpers.
- Per-task artifacts (BA→CR output) live under `tasks/<slug>/` — **gitignored** (local only).

## Dev flow (per task)

```
/branch  →  /ba  →  /tl  →  /dev  →  /qa  →  /cr  →  /pr-prep  →  /pr
                  (req)   (plan)  (code)  (test)  (review)          (push + PR by user)
```

Each phase has a hard gate: its predecessor's artifact must exist on disk before the next phase starts. See `skills/task-artifacts/SKILL.md`.

## Key conventions (quick reference)

| Topic | Rule |
|-------|------|
| Stack | Electron + Vue 3 / Vite / TS strict (renderer) · Node (main) · pnpm · electron-vite |
| Processes | `renderer` (untrusted UI) · `preload` (allowlist bridge) · `main` (trust boundary) · `shared` (types) |
| Branch | `<type>/<desc>` off `main`; release = electron-builder installer |
| Commit | Conventional Commits, English, one purpose each, **no `Co-Authored-By`** |
| Language | Mirror user (chat) · English code/git · UI copy EN/i18n (no hardcoded hex) |
| Security | **The 8 Electron invariants** (`security.md`) — top priority |
| Secrets | API key in main only (config `.json`, gitignored); never reaches the renderer |
| Errors | IPC returns `{ ok: false, error: { code, message } }`; no stack trace/path across the boundary |
| Persistence | **None** — no database |
| Verification | `pnpm typecheck && lint && test && build` this turn before claiming done |
| Automation | Claude drafts; the user pushes / opens PR / changes repo settings |

> The repo is being scaffolded — rules describe the **target** `src/` layout; paths not yet on disk are marked **new**.
