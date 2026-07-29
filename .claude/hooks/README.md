# Hooks

Shell scripts that fire on Claude Code lifecycle events. Configured in `.claude/settings.local.json` (per-user, gitignored) or `.claude/settings.json` (shared).

## Available hooks

| Hook | Event | Purpose |
|---|---|---|
| `block-secrets.sh` | `PreToolUse` | Deny reads of `.env*`, `secrets/`, `credentials.*`, SSH keys, `*.pem\|key\|p12\|pfx`, `.npmrc`, `.git-credentials` via Read/Edit/Write or Bash (`cat/grep/...`). The API-key config `.json` should also be gitignored and left unopened. |
| `stop-summary.sh` | `Stop` | When Claude finishes, summarize uncommitted changes, warn if on `main`, and list missing `tasks/<slug>/` artifacts |

All scripts:
- `#!/usr/bin/env bash`, self-contained
- Use `python3` for JSON parsing of stdin
- Fail-soft: errors don't block tool execution (except `block-secrets.sh`, which is intentionally a deny gate that fails CLOSED)
- Read JSON event payload from stdin (Claude Code convention)

## Make executable

```bash
chmod +x .claude/hooks/*.sh
```

## Manual smoke test

```bash
# block-secrets — should DENY .env / .env.local, ALLOW README.md / .env.example
echo '{"tool_name":"Read","tool_input":{"file_path":".env"}}' | .claude/hooks/block-secrets.sh
echo '{"tool_name":"Read","tool_input":{"file_path":".env.local"}}' | .claude/hooks/block-secrets.sh
echo '{"tool_name":"Read","tool_input":{"file_path":".env.example"}}' | .claude/hooks/block-secrets.sh
echo '{"tool_name":"Read","tool_input":{"file_path":"README.md"}}' | .claude/hooks/block-secrets.sh

# stop-summary — shows uncommitted state + branch warning + missing task artifacts
.claude/hooks/stop-summary.sh
```

## Wiring

Hooks are NOT auto-wired. This repo wires them in `.claude/settings.local.json` (per-user):

```json
{
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "Read|Edit|Write|Bash",
        "hooks": [
          { "type": "command", "command": "$CLAUDE_PROJECT_DIR/.claude/hooks/block-secrets.sh" }
        ]
      }
    ],
    "Stop": [
      {
        "hooks": [
          { "type": "command", "command": "$CLAUDE_PROJECT_DIR/.claude/hooks/stop-summary.sh" }
        ]
      }
    ]
  }
}
```

`$CLAUDE_PROJECT_DIR` resolves to the project root automatically.

## Anti-patterns (don't add)

- ❌ Auto-commit / auto-push on Stop — the user pushes.
- ❌ Auto-PR creation — opening a PR is a manual, user-authorized step.
- ❌ Run the full test/build on every Edit — too slow.
- ❌ Hooks that modify files written by Edit/Write — circular.

## Reference

- Claude Code hooks: https://docs.claude.com/en/docs/claude-code/hooks
- Events: `PreToolUse`, `PostToolUse`, `UserPromptSubmit`, `Stop`, `SessionStart`, `SessionEnd`, `Notification`, …
