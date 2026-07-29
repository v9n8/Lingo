# Contributing Rules

TL;DR entry point. The rule files below are authoritative for details.

## TL;DR

1. Branch off `main`. Format: `<type>/<short-kebab-description>` (2 segments, kebab-case, English). Use `/branch`.
2. Commit in meaningful units — one purpose per commit. Conventional Commits, English. Use `/commit`.
3. Run the verification loop before push (see `verification-loop.md`).
4. Open a PR into `main`, fill the template, link the issue (`Fixes #<n>`), self-assign. Use `/pr`.
5. Review feedback: address each comment (one commit per comment), push, reply with `/review-comment`.
6. Merge criteria: CI green + verification evidence in the PR + conversations resolved. Squash-merge.
7. A **release** is `pnpm package` (electron-builder) off `main`, tagged `vX.Y.Z` — not a branch.

## See

- `architecture.md` — Electron 3-process stack, layering, trust boundary
- `security.md` — the 8 Electron invariants (top priority)
- `coding-guide.md` — KISS/DRY/SRP/YAGNI, TS, Vue/main layering, error handling
- `branch-strategy.md` — `main` + `<type>/<desc>`, releasing an installer
- `commit-convention.md` — commit format
- `pull-request.md` — PR rules & merge criteria
- `review-process.md` — review flow
- `verification-loop.md` — what to run before push
- `language-conventions.md` — chat (mirror) / English (code+git) / UI copy

## What Claude does NOT do automatically

- ❌ `git push` — the user pushes.
- ❌ `gh pr create` / `gh pr merge` — the user opens / merges the PR after `/pr`.
- ❌ Change branch protection / repo settings — the user does this in the GitHub UI.
- ❌ Read the real config file / secrets, or pass the API key into the renderer.
- ❌ Weaken a security option (`contextIsolation`, `sandbox`, CSP) to make something work.
