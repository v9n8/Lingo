# Pull Request Rules

Drafted by [`/pr`](../commands/pr.md).

## Pre-PR checklist

- [ ] Verification loop completed (see `verification-loop.md`)
- [ ] Behavior verified locally (evidence captured for the PR — screenshot / `pnpm dev` note / test output)
- [ ] Commits granular (one purpose each — see `commit-convention.md`)
- [ ] Branch pushed and up to date with `origin/main` (rebase if behind)
- [ ] Self-assigned

## Base branch

All PRs target **`main`**. There is no `develop`/`release` branch and no promotion PRs.

## PR title

Conventional Commits, English, imperative — a summary of the whole branch:

```
feat(translate): add translate panel
fix(main): validate IPC config path
```

## Body

Keep it lightweight (personal repo). Suggested sections:

```markdown
## Summary
<one or two lines — what and why>

## Related issue
- Fixes #<n>   (if any)

## Changes
- main: <handlers/services touched>
- preload: <exposed API changes>
- renderer: <views/composables/stores touched>
- shared: <IPC/types changes>

## Verification
<screenshots / pnpm dev note / test output>
<REQUIRED — show evidence it works, incl. security invariants if IPC/preload/window changed>

## Notes
<breaking changes, follow-ups>
```

## Rules

- **One PR per logical change.** If commits span unrelated changes → split.
- Link the issue with `Fixes #<n>` when one exists.
- **Verification evidence is required** in the description — including a note on the relevant `security.md` invariants when IPC / preload / window options / networking changed.
- Re-request review after addressing comments.

## Merge criteria

- CI green (typecheck + lint + test + build)
- Verification evidence present
- All review conversations resolved
- **Squash-merge** into `main` (linear history)

## What Claude does NOT do (automation)

- ❌ `git push` — the user pushes.
- ❌ `gh pr create` / `gh pr merge` — the user opens / merges.
- ❌ Change branch-protection / repo settings.
- ❌ `--no-verify` without user authorization.

Claude **drafts** the PR title/body; the user reviews and acts.
