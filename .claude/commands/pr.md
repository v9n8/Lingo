---
description: Draft a pull-request title and body (in the repo's PR format) for the current branch, following pull-request.md
allowed-tools: Bash(git status:*), Bash(git diff:*), Bash(git log:*), Bash(git branch:*), Bash(gh pr:*)
---

# /pr

You will draft a PR title + body following [`pull-request.md`](../rules/pull-request.md). Then **stop** — let the user copy the output and run `gh pr create` (or open the GitHub UI) themselves.

All PRs target **`main`** — there is no `develop`/`release` branch and no promotion PRs.

## Procedure

1. **Inspect state** — run in parallel:
   - `git branch --show-current`
   - `git log origin/main..HEAD --oneline` (commits this branch contributes)
   - `git diff origin/main...HEAD --stat` (file-level scope)
   - `git diff origin/main...HEAD` (the full diff — read selectively for context)
   - `gh pr view 2>/dev/null` (if a PR already exists, suggest `gh pr edit` instead)

2. **Compose title** — Conventional Commits, English, summary of the *whole branch*, ≤ 72 chars:

   ```
   <type>(<scope>): <short description>
   ```

3. **Compose body** using the template:

   ```markdown
   ## Summary
   <one or two lines — what and why>

   ## Related issue
   - Fixes #<n>   (omit if none)

   ## Changes
   - main: <handlers/services/adapters touched>
   - preload: <exposed API changes>
   - renderer: <views/composables/stores touched>
   - shared: <IPC channel / type changes>

   ## Verification
   <screenshots / pnpm dev note / test output>
   <REQUIRED — evidence it works. If IPC/preload/window/networking changed,
    note which security.md invariants you re-checked.>

   ## Notes
   <breaking changes, follow-ups>
   ```

   Drop a `Changes` bullet for any process not touched.

4. **Output** the title and body in code blocks. **DO NOT** run `gh pr create` — that's a write op that needs explicit user authorization.

## Rules

- If commits span multiple unrelated changes → warn the user; suggest splitting into multiple PRs.
- If verification evidence is missing → flag it; merge criteria require evidence.
- If the branch hasn't been pushed → tell the user to `git push -u origin <branch>` first.
- If the branch is behind `origin/main` → tell the user to rebase first.

## Output template

```
PR title:
<title>

PR body:
<body>

Suggested command (run manually):
gh pr create --base main --head <current-branch> --title "<title>" --body "<body>"
```
