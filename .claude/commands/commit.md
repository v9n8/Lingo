---
description: Draft a Conventional-Commit-style commit message for the currently staged changes, following the repo's commit-convention.md
allowed-tools: Bash(git status:*), Bash(git diff:*), Bash(git log:*), Bash(git branch:*)
---

# /commit

You will draft a commit message following [`commit-convention.md`](../rules/commit-convention.md). Then **stop** — let the user review and run `git commit` themselves (or instruct you to).

## Procedure

1. **Inspect state** — run in parallel:
   - `git status --short`
   - `git diff --staged` (if anything is staged) OR `git diff` (if not)
   - `git log -5 --oneline` (to match style of recent commits)
   - `git branch --show-current`

2. **Pick `type`** (Conventional Commits): `feat` · `fix` · `docs` · `refactor` · `test` · `chore` · `perf` · `ci` · `style`.

3. **Pick `scope`** (optional) — area touched:
   - Process: `main`, `preload`, `renderer`, `shared`
   - Concern: `ipc`, `security`, `theme`, `build`, `ci`, `deps`, `docs`
   - Domain: `translate`, `settings`

   Omit if the change spans multiple.

4. **Subject line**: imperative mood, no trailing period, total line ≤ 72 chars.

5. **Body** (only if the "why" isn't obvious): 1–3 short paragraphs explaining WHY; note breaking changes with a `BREAKING CHANGE:` paragraph.

6. **Footer** (optional): `Fixes #<issue>` — only if the change actually closes a GitHub issue.

7. **Output** the message in a code block. **DO NOT** run `git commit` unless explicitly asked.

## Output template

```
<type>(<scope>): <subject>

<body — optional>

Fixes #<issue>   # optional
```

## Rules

- Never use `--amend` unless the commit is unpushed AND the user explicitly asks.
- Never use `--no-verify` unless the user explicitly authorises.
- **If the diff contains a secret** (API key value, `Bearer ` token, a real config `.json`) → STOP and warn the user.
- If many unrelated changes are staged → ask the user if they want to split into multiple commits.
- If on `main` → warn the user; commits should be on a feature branch (`<type>/<desc>`).

## Examples

Input: staged diff adds the translate panel view + wires it to `translate:run`, branch `feature/translate-panel`.

```
feat(translate): add translate panel wired to translate:run

Renders source/target selectors and calls window.api.translate();
main validates input and returns the structured result.
```

Input: a small typo fix in a doc.

```
docs: fix typo in architecture trust-boundary section
```
