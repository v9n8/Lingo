---
description: "Enter Code Review mode — final gate before PR. Reviews the diff against rules, plan, and AC. Produces review.md with verdict."
---

**Response language:** mirror the user.

# /cr — Code Reviewer entry point

Spawn the `cr` subagent (`.claude/agents/cr/AGENT.md`):

> Use the `cr` subagent to review the diff for: <issue # or slug>

The agent reads all artifacts (req/plan/break/test), reads the full `git diff origin/main...HEAD`, runs rule + security-invariant checks, and writes `tasks/<slug>/review.md`.

## Hard gate

Outcome is **APPROVED** only when:
1. All artifacts present (req / plan / break / test)
2. Zero block findings, zero major findings
3. Verification green (`pnpm typecheck && pnpm lint && pnpm test && pnpm build`)
4. AC-ID coverage 100%

If APPROVED → user can run `/pr` to draft the PR.
If CHANGES_NEEDED → handoff back to `/dev` with the blocker list.

> Note: `/cr` is the pipeline gate (artifacts + AC coverage). For an ad-hoc quality/bug pass on the working diff, the built-in `/code-review` skill is also available.
