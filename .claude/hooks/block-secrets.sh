#!/usr/bin/env bash
#
# PreToolUse hook — block reads/writes of sensitive files.
#
# Blocks Read/Edit/Write on .env*, secrets/, credentials, SSH keys,
# *.pem/*.key/*.p12/*.pfx, .npmrc, etc. In v9n8Lingo the API key lives in a
# local config .json (read only by the main process) — keep that file out of
# reads/commits too; if it isn't matched here, gitignore it and don't open it.
# Blocks Bash commands that reference those paths (cat/grep/redirection/...).
#
# Matching is token + basename based (not a single anchored regex) so paths that
# appear mid-command (e.g. `cat .env`, `grep KEY .env.local`) are caught.
#
# Template files (.env.example/.sample/.template/.dist) are allowed.
# Aligned with .claude/rules/security.md.

set -euo pipefail

INPUT=$(cat)

read -r -d '' PYCODE <<'PY' || true
import sys, json, re

data = json.load(sys.stdin)
tool = data.get('tool_name', '')
ti = data.get('tool_input', {}) or {}

def is_sensitive(p):
    if not p:
        return False
    # strip quotes / redirection leftovers / whitespace
    p = p.strip().strip('\'"').lstrip('<>').strip().strip('\'"')
    if not p:
        return False
    low = p.lower()
    # directory-component patterns (anywhere in the path)
    if re.search(r'(^|/)secrets/', low):
        return True
    if re.search(r'(^|/)\.ssh/', low):
        return True
    if '.aws/credentials' in low:
        return True
    # filename (basename) patterns
    name = p.split('/')[-1]
    # .env files: block real/secret ones; ALLOW public templates
    # (*.example/.sample/.template/.dist). Blocks bare .env, .env.local
    # (.env.local), and any other .env.<x>.
    if re.match(r'\.env(\.|$)', name):
        if name.endswith(('.example', '.sample', '.template', '.dist')):
            return False
        return True
    if name in ('.npmrc', '.git-credentials'):
        return True
    if re.match(r'credentials\.(json|yaml|yml)$', name):
        return True
    if re.match(r'id_(rsa|dsa|ecdsa|ed25519)$', name):
        return True
    # Generic secret-bearing var files (kept as a safety net; not used by this
    # Electron project, which stores its API key in a gitignored config .json).
    if name.endswith('.tfvars'):
        return True
    if re.search(r'\.(pem|key|p12|pfx)$', name):
        return True
    return False

def deny(reason):
    print(json.dumps({
        "hookSpecificOutput": {
            "hookEventName": "PreToolUse",
            "permissionDecision": "deny",
            "permissionDecisionReason": reason
        }
    }))
    sys.exit(0)

hint = ("Use a placeholder like {{TRANSLATE_API_KEY}} when documenting secrets "
        "(see .claude/rules/security.md).")

if tool in ('Read', 'Edit', 'Write'):
    p = ti.get('file_path', '')
    if is_sensitive(p):
        deny(f"block-secrets.sh: '{p}' matches a sensitive pattern. {hint}")
elif tool == 'Bash':
    cmd = ti.get('command', '')
    # split on shell separators so each path argument is checked on its own
    for tok in re.split(r'[\s;&|()<>=]+', cmd):
        if is_sensitive(tok):
            deny(f"block-secrets.sh: command references sensitive file '{tok}'. {hint}")
PY

# Resolve a runnable python3. Prefer stable absolute paths over a PATH-resolved
# shim (e.g. pyenv): the shim can exit non-zero when its environment isn't
# initialized in a subprocess, which previously made this guard fail closed and
# deny every tool call. Skip any candidate that can't actually execute.
PYBIN=""
for cand in /usr/bin/python3 /opt/homebrew/bin/python3 /usr/local/bin/python3 python3; do
  if command -v "$cand" >/dev/null 2>&1 && "$cand" -c '' >/dev/null 2>&1; then
    PYBIN="$cand"
    break
  fi
done

# Security gate: must fail CLOSED. If no interpreter can run or the script
# errors, DENY rather than silently allowing — this hook is the only guard for
# secret reads via Bash (e.g. `cat .env`).
if [ -z "$PYBIN" ]; then
  printf '%s\n' '{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":"block-secrets.sh: no runnable python3 found; denying to be safe. Install python3 or expose /usr/bin/python3."}}'
  exit 0
fi

set +e
DECISION=$(printf '%s' "$INPUT" | "$PYBIN" -c "$PYCODE" 2>/dev/null)
RC=$?
set -e
if [ "$RC" -ne 0 ]; then
  printf '%s\n' '{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":"block-secrets.sh: secret-guard evaluation failed; denying to be safe. Ensure python3 is available."}}'
  exit 0
fi
if [ -n "$DECISION" ]; then
  printf '%s\n' "$DECISION"
fi
exit 0
