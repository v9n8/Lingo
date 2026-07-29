---
description: "Enter Tech Lead mode — design the technical solution and produce an approved plan. Requires tasks/<slug>/requirements.md to exist."
---

**Response language:** mirror the user.

# /tl — Tech Lead entry point

Spawn the `tl` subagent (`.claude/agents/tl/AGENT.md`):

> Use the `tl` subagent to design the solution for: <user's request or issue #>

Relay clarifying questions and trade-off comparisons verbatim. Don't collapse option tables — they're how the user makes the decision.

## Hard gate

Do NOT proceed to `/dev` until:
1. `tasks/<slug>/requirements.md` exists (BA done)
2. The agent has presented the plan
3. The user has explicitly approved
4. `tasks/<slug>/plan.md` exists on disk
5. AC-ID coverage table is complete (every AC mapped to ≥ 1 task)
