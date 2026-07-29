---
name: task-artifacts
description: "Convention for per-issue artifacts under tasks/<slug>/ — file locations, naming, AC-ID immutability, and phase gates."
---
# task-artifacts

Artifacts produced by the BA → TL → Dev → QA → CR pipeline live under `tasks/<slug>/`. **The folder is gitignored** (local-only); artifacts exist so each phase has a checked input and a written output, not as repo history.

## Folder layout

```
tasks/
└── <slug>/
    ├── requirements.md   (BA output)
    ├── plan.md           (TL output)
    ├── break-task.md     (Dev output, updated as work progresses)
    ├── test-checklist.md (QA output)
    └── review.md         (CR output)
```

- `<slug>` = the branch's description segment (e.g. `translate-panel`).
- If the work has a GitHub issue, you may prefix it: `tasks/12-apikey-config/`.

## AC-ID convention

Acceptance Criteria IDs are minted in `requirements.md` as `AC-001`, `AC-002`… **IDs are immutable** once requirements are approved. Downstream artifacts reference these IDs:

- `plan.md` — each task lists the AC-IDs it covers.
- `break-task.md` — each completed task confirms which AC-IDs are now satisfied.
- `test-checklist.md` — every AC-ID has a verdict.
- `review.md` — verdict depends on every AC-ID being satisfied.

## File templates

### `requirements.md`

```markdown
# Requirements — <slug> <title>

## Context
- Issue: #<n> (if any)
- Process(es) touched: main / preload / renderer / shared
- Trust boundary: which privileged work (fs / network / secret) happens in main

## Problem
<1–2 paragraphs>

## User Stories
- US-1: As a <role>, I want <action> so that <benefit>.

## Functional Requirements
- FR-1: ...

## Non-Functional Requirements
- NFR-1: ... (perf / a11y / theming / security invariant)

## Acceptance Criteria
- AC-001: GIVEN ... WHEN ... THEN ...
- AC-002: ...

## Out of scope
- ...

## Open questions
- ...
```

### `plan.md`

```markdown
# Plan — <slug> <title>

## Goal
<1 line>

## Affected files (by process)
- main: path (modify/new — why)
- preload: path
- renderer: path
- shared: path

## IPC contract
- channel: `translate:run` — request `{ text, from, to }` → response `{ ok, data | error }`
- preload method: `window.api.translate(req): Promise<Result>`
- input validation done in main handler

## Tasks (ordered)
1. T1 — covers AC-001, AC-002 — ~1 commit
2. T2 — covers AC-003 — ~1 commit

## Risks / open questions
- ...

## AC coverage
| AC-ID | Task |
|---|---|
| AC-001 | T1 |
```

### `break-task.md`

```markdown
# Break-task — <slug>

## Progress
- [x] T1 — <summary> — commit <sha>
- [ ] T2 — in_progress
- [ ] T3 — pending

## Verification log
- T1: typecheck ✅ lint ✅ test ✅ build ✅ · security invariants re-checked ✅ (note)
```

### `test-checklist.md`

```markdown
# Test checklist — <slug>

| AC-ID | Verdict | Evidence | Notes |
|---|---|---|---|
| AC-001 | PASS | screenshot, step | |
| AC-002 | MANUAL | repro steps | needs live translate API + key |
| AC-003 | FAIL | ... | back to Dev |

## Build / lint / test
- typecheck ✅ · lint ✅ · test ✅ · build ✅

## Security spot-check (the 8 invariants)
- contextIsolation + sandbox on, nodeIntegration off: ✅
- preload = fixed allowlist (no raw ipcRenderer): ✅
- every IPC arg validated in main (malformed input rejected): ✅
- API key never reaches renderer / bundle: ✅
- fs paths confined (no traversal): ✅
- navigation locked + CSP present: ✅
- no SSRF (outbound only to allowlisted host): ✅
- no eval / no v-html with untrusted data: ✅
- real config file / secrets not committed: ✅
```

### `review.md`

```markdown
# Review — <slug>

## Verdict: APPROVED | CHANGES_NEEDED

## Findings
| Severity | File:line | Issue | Suggested fix |
|---|---|---|---|
| block | src/preload/index.ts:20 | exposes raw ipcRenderer to renderer | expose named allowlisted methods only |
| major | src/renderer/src/views/Translate.vue:42 | calls fetch directly | route through window.api |

## AC coverage check
- 100% (or list gaps)

## Notes for PR / next steps
- ...
```

## Phase gates

| Gate | Required before next phase |
|---|---|
| BA → TL | `requirements.md` exists; user approved |
| TL → Dev | `plan.md` exists; AC coverage table complete |
| Dev → QA | all tasks in `break-task.md` done; typecheck+lint+test(+build) green |
| QA → CR | `test-checklist.md` exists; every AC has a verdict; no unresolved FAIL |
| CR → PR | `review.md` verdict = APPROVED |

A phase MUST NOT start without its predecessor's artifact on disk.
