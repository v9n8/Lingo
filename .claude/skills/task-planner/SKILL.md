---
name: task-planner
description: "Break work into ordered, commit-sized tasks. Each task has a clear scope, AC coverage, and verification step."
---
# task-planner

Used by TL (during `plan.md`) and Dev (during `break-task.md`) to decompose work.

## Rules

1. **One concern per task.** A task changes either: scaffold, one IPC channel end-to-end, one main service, one renderer view/composable, one Pinia store, one shared type, or one doc. Mixed-concern commits are bad for review.
2. **Commit-sized.** A task produces 1 commit, ≤ ~200 lines diff. If bigger → split.
3. **Ordered.** Dependencies first: shared types/IPC contract before the code that uses them; main handler+service before the preload method; preload method before the renderer that calls it; scaffold before features.
4. **AC-mapped.** Every task references ≥1 AC-ID. Tasks with no AC = scope creep, drop.
5. **Verifiable.** Each task has a "done when" check: typecheck+lint+test(+build) green, the view renders, the IPC round-trip returns the expected shape, and (for privileged changes) the security invariants still hold.

## Decomposition heuristic

For a feature (e.g. a translate panel), contract-first / main-to-renderer:

1. **Shared contract** — channel name + request/response types in `src/shared/ipc.ts` / `types.ts`
2. **Main service** — `src/main/services/<x>.ts`: business logic, no Electron/IPC types
3. **Main adapter** (if needed) — `src/main/adapters/`: the http/fs edge (allowlisted host, path-confined)
4. **Main IPC handler** — `src/main/ipc/`: validate args, call the service, return the result envelope
5. **Preload method** — expose one named, allowlisted function via `contextBridge`
6. **Renderer store/composable** — calls `window.api.*`, holds feature state (Pinia/composable)
7. **Renderer view/component** — renders + calls the composable; Tailwind + `useTheme()`, no hardcoded hex
8. **Tests** — Vitest for the service + composable (success + error paths)
9. **Docs** — update if the contract/scope changed

Each is its own task / commit.

## Anti-pattern

❌ "Implement the translate feature" — too big, untestable mid-way.
❌ "Add view + fix typo + bump dep" — multiple concerns.
❌ "TBD" task with no done-when — not actionable.

## Output

Use the table format in `task-artifacts` (`plan.md` AC coverage + `break-task.md` progress).
