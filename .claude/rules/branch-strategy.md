# Branch Strategy

Simple single-mainline model for a personal desktop app. Branch creation is scripted by [`/branch`](../commands/branch.md).

```mermaid
flowchart LR
    feat(["<type>/<desc><br/>(feature/fix/chore/docs/refactor/test)"]) -->|PR squash| main
    main -. "pnpm package (electron-builder)" .-> rel{{Release / installer}}
    tag(["git tag vX.Y.Z"]) -.-> main
```

| Branch | Role |
|--------|------|
| `main` | The one integration branch. Always buildable. Feature branches PR-merge (squash) into it. |
| `<type>/<desc>` | Short-lived working branches off `main`. |

There is **no** `develop` / `release` branch and **no** promotion/sync-branch dance — that machinery was for a multi-environment web deploy. A **release** here is just packaging `main` into an installer with `pnpm package` (electron-builder), tagged `vX.Y.Z`.

## Working branch format

```
<type>/<short-kebab-description>
```

**Exactly 2 segments**, lowercase, kebab-case description (3–5 words), no underscores, no spaces, no issue number, no leading `#`. Examples:

```
feature/translate-panel
fix/apikey-config-load
chore/upgrade-electron
refactor/ipc-contract
```

## Types & base branch

| Type | Purpose | Base |
|------|---------|------|
| `feature` | New feature or improvement | `main` |
| `fix` | Bug fix | `main` |
| `chore` | Deps / config / build / tooling | `main` |
| `docs` | Documentation only | `main` |
| `refactor` | Restructure, no behavior change | `main` |
| `test` | Add / update tests | `main` |

## Creating a branch

```bash
git fetch origin
git checkout -b <type>/<desc> origin/main
```

## Merging

- Open a PR into `main`, squash-merge (keeps history linear).
- Delete the branch after merge.
- Rebase onto `origin/main` if it has moved while your PR was open.

## Releasing an installer

1. Merge everything for the release into `main`.
2. Verify: `pnpm typecheck && pnpm lint && pnpm test && pnpm build`.
3. `pnpm package` (electron-builder) → installer artifacts.
4. Tag: `git tag vX.Y.Z && git push origin vX.Y.Z` (the user pushes).
