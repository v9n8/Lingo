# Commit Convention

[Conventional Commits](https://www.conventionalcommits.org/) — **English**, imperative mood. Drafted by [`/commit`](../commands/commit.md).

## Format

```
<type>(<scope>): <subject>

[body — why, not what]

[footer — Fixes #<issue>]
```

## Types

| type | Purpose |
|------|---------|
| `feat` | New feature |
| `fix` | Bug fix |
| `docs` | Documentation only |
| `style` | Formatting, no semantic change |
| `refactor` | Restructure, no behavior change |
| `test` | Add / update tests |
| `chore` | Build, deps, tooling, config |
| `perf` | Performance improvement |
| `ci` | CI/CD configuration |

## Scope (optional)

Area affected — the process or module touched:

- Process: `main`, `preload`, `renderer`, `shared`
- Cross-cutting concern: `ipc`, `security`, `theme`, `build`, `ci`, `deps`, `docs`
- Domain: `translate`, `settings`

Omit when the change spans several.

## Rules

- Subject: imperative ("add", not "added"/"adds"), no trailing period, total line ≤ 72 chars.
- **One commit per purpose** — split mixed concerns (UI ≠ logic ≠ style).
- Body explains **why**; English.
- Footer `Fixes #<issue>` only when the change actually closes a GitHub issue. Branch names carry no issue number.
- No `--amend` (unless unpushed AND the user asks) / no `--no-verify` unless the user explicitly authorizes.
- No `Co-Authored-By` / AI-attribution trailer.
- If the diff contains a secret (API key value, `Bearer ` token, a real config `.json`) → **STOP and warn**.

## Examples

```
feat(translate): add translate panel with source/target selectors

Wires the renderer view to the translate:run IPC channel per the plan.
```

```
fix(main): confine config path to userData dir

Reject renderer-supplied paths that escape the app config directory
(security.md invariant 5). Fixes #12
```

```
refactor(ipc)!: rename translate channel to translate:run

BREAKING CHANGE: the preload bridge method translate() now invokes
translate:run; older renderers must update.
```
