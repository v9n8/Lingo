---
description: "Enter QA mode — verify implementation against AC-IDs. Produces test-checklist.md."
---

**Response language:** mirror the user.

# /qa — QA entry point

Spawn the `qa` subagent (`.claude/agents/qa/AGENT.md`):

> Use the `qa` subagent to verify the implementation for: <issue # or slug>

The agent runs verification (`pnpm typecheck && pnpm lint && pnpm test` + `pnpm build` if bundle affected), verifies each AC functionally via `pnpm dev`, spot-checks the 8 Electron security invariants, marks manual-only paths, and writes `tasks/<slug>/test-checklist.md`.

## Hard gate

Do NOT proceed to `/cr` until:
1. `tasks/<slug>/break-task.md` exists (Dev done)
2. Every AC-ID has a verdict in `test-checklist.md`
3. No unresolved FAIL remains
4. Verification green for every side touched: `pnpm typecheck && pnpm lint && pnpm test`
