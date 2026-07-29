---
description: Create a new working branch following the repo's branch-strategy
allowed-tools: Bash(git fetch:*), Bash(git checkout:*), Bash(git branch:*), Bash(git status:*)
---

# /branch

Create a new working branch with the 2-part naming pattern from [`branch-strategy.md`](../rules/branch-strategy.md):

```
<type>/<short-kebab-description>
```

Issue number is **not** part of the branch name — link issues in the PR body / commit footer instead. There is no `develop`/`release` branch — everything is based off `main`.

## Procedure

1. Ask the user (if not provided as args):
   - Branch type (`feature` | `fix` | `chore` | `docs` | `refactor` | `test`)
   - Short description (3–5 words, kebab-case)

2. Base branch is always `main`.

3. Run:
   ```bash
   git fetch origin
   git checkout -b <type>/<desc> origin/main
   ```

4. Confirm the branch was created and report the next step (e.g. "Edit files, then run `/commit` to draft a commit message").

## Rules

- **2 path segments only**: `<type>/<description>`. Anything else (username, sprint, issue number) is wrong.
- Description: lowercase, kebab-case, 3–5 words, no underscores, no spaces.
- If the user is already on a non-`main` branch with uncommitted changes → warn and ask before switching.

## Examples

User: `/branch feature translate-panel`
You: fetch origin, then `git checkout -b feature/translate-panel origin/main`.

User: `/branch fix apikey-config-load`
You: fetch origin, then `git checkout -b fix/apikey-config-load origin/main`.

## Anti-patterns

| ❌ Wrong | Why | ✅ Right |
|---|---|---|
| `feature/123/translate-panel` | Issue numbers belong in the PR/commit footer | `feature/translate-panel` |
| `huan/feature/translate-panel` | No username segment in this repo | `feature/translate-panel` |
| `translate-panel` | Missing the type prefix | `feature/translate-panel` |
