---
description: "Enter Developer mode — implement the approved plan. Requires tasks/<slug>/requirements.md and plan.md."
---

**Response language:** mirror the user. Code & code comments: English.

# /dev — Developer entry point

Spawn the `dev` subagent (`.claude/agents/dev/AGENT.md`):

> Use the `dev` subagent to implement the plan for: <issue # or slug>

The agent works through tasks in `plan.md`, commits per task (no `Co-Authored-By`, no `git push`), and updates `tasks/<slug>/break-task.md`.

## Hard gate

Do NOT proceed to `/qa` until:
1. `tasks/<slug>/plan.md` exists (TL done)
2. All tasks in `break-task.md` marked done
3. Verification green for every side touched: `pnpm typecheck && pnpm lint && pnpm test` (+ `pnpm build` if bundle affected)
4. Every AC-ID has supporting code in the diff

## Constraints

- Never `git push` — the user pushes manually.
- Never `gh pr create` / `mcp__github__create_pull_request` — the user opens the PR after `/pr`.
- Conventional Commits; no `Co-Authored-By` trailer; no `--no-verify`.
- **Never weaken a security invariant** (`contextIsolation`, `sandbox`, CSP, preload allowlist, IPC validation) to make something work. Keep the API key in main.
- **Minimal comments.** Add a comment only for non-obvious **why** (security rationale, edge case, workaround) — short, English. No line-by-line narration, no commented-out code.
