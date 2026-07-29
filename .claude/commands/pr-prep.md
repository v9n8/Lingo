---
description: Pre-flight checks before opening a PR (branch, history, commits, verification, secrets). Read-only — never pushes.
allowed-tools: Bash(git status:*), Bash(git log:*), Bash(git rev-parse:*), Bash(git branch:*), Bash(git diff:*)
---

# /pr-prep

Verify the current branch is ready to open a PR. Read-only — never push, never run `gh` write commands. When everything passes, hand off to `/pr` to draft the PR body.

## Checks

Run and report the result of each:

1. **Branch name** — `git branch --show-current`
   - Must match `<type>/<desc>` (2 segments). Flag `main`.
2. **Base branch** — always `main`.
3. **Commits ahead** — `git log --oneline origin/main..HEAD`
   - Must have ≥1 commit. List them.
4. **Up to date with base** — `git log --oneline HEAD..origin/main`
   - If `main` has moved, suggest rebasing onto `origin/main`.
5. **Working tree clean** — `git status --short`
   - Flag uncommitted changes.
6. **Commit messages** — each follows Conventional Commits (`commit-convention.md`).
7. **No co-author trailer** — `git log origin/main..HEAD --format=%B | grep -i "co-authored-by"`
   - Must be empty. Flag any match.
8. **No secrets / unwanted files** — scan the diff for the real config `.json`, an API key value, `Bearer ` tokens, credentials, large artifacts.
9. **Verification reminder** — remind the user to have run the loop for the side(s) touched:
   - `pnpm typecheck && pnpm lint && pnpm test` (+ `pnpm build` if bundle affected)
   - For IPC / preload / window / networking / config changes: manual `security.md` invariant re-check via `pnpm dev`.

## Output

- A pass/fail checklist for the items above.
- If everything passes, print the push command for the user to run, then suggest `/pr`:

  ```bash
  git push -u origin <current-branch>
  ```

## Constraints

- Do **not** run `git push` or any `gh`/MCP write command — only report and suggest.
- Do not modify history automatically; if a rebase/reword is needed, explain and let the user confirm.
