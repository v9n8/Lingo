---
description: "Enter Business Analyst mode — produce approved requirements (with AC IDs) before any technical design or implementation. Use on new feature requests, bug reports, or change requests."
---

**Response language:** mirror the user.

# /ba — Business Analyst entry point

Spawn the `ba` subagent (`.claude/agents/ba/AGENT.md`) with the user's request verbatim:

> Use the `ba` subagent to analyze this request: <user's request>

Relay every clarifying question and the final requirements draft from the agent to the user **without modification or summarization**. Do not paraphrase the AC table — IDs are immutable traceability anchors.

## Hard gate

Do NOT proceed to `/tl` or any implementation until:
1. The agent has presented requirements
2. The user has explicitly approved them
3. `tasks/<slug>/requirements.md` exists on disk
