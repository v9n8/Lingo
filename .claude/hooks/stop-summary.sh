#!/usr/bin/env bash
#
# Stop hook — when Claude finishes, report uncommitted work and missing
# task artifacts for the current work. Informational only; doesn't block.

set -uo pipefail

# Find project root (the directory containing this hook's parent .claude/)
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"

cd "$PROJECT_ROOT" 2>/dev/null || exit 0
[[ -d ".git" ]] || exit 0

LINES=()

CHANGED=$(git status --porcelain 2>/dev/null | wc -l | tr -d ' ')
BRANCH=$(git branch --show-current 2>/dev/null || echo "")

if [[ "$CHANGED" != "0" && -n "$BRANCH" ]]; then
  LINES+=("💡 $BRANCH: $CHANGED uncommitted change(s) — use /commit when ready (or /pr to draft a PR).")
fi

# Warn when work is happening directly on the protected branch.
case "$BRANCH" in
  main)
    LINES+=("⚠️  On 'main' — feature work belongs on <type>/<desc>. Run /branch first.")
    ;;
esac

# Best-effort task-artifact reminder. Branches are <type>/<desc>, so we derive
# the slug from the description segment and look under tasks/<slug>/
# (gitignored, local-only).
SLUG=$(echo "$BRANCH" | sed -nE 's|^[^/]+/(.+)$|\1|p')
if [[ -n "$SLUG" ]]; then
  TASK_DIR="$PROJECT_ROOT/tasks/$SLUG"
  if [[ -d "$TASK_DIR" ]]; then
    MISSING=()
    for f in requirements.md plan.md break-task.md test-checklist.md review.md; do
      [[ -f "$TASK_DIR/$f" ]] || MISSING+=("$f")
    done
    if [[ ${#MISSING[@]} -gt 0 ]]; then
      LINES+=("📋 tasks/$SLUG missing: ${MISSING[*]}")
    fi
  fi
fi

if [[ ${#LINES[@]} -gt 0 ]]; then
  printf '\n'
  for line in "${LINES[@]}"; do
    printf '%s\n' "$line"
  done
fi

exit 0
