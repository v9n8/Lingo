# Break-task — ai-settings-config-lingo

Branch: `feature/ai-settings-config-lingo` (off `master`).
Plan: `tasks/ai-settings-config-lingo/plan.md` · Requirements: `requirements.md` (AC-001..AC-010).

Order: T1 → T2 → **T3 before T4** → T5 → T6.

| Task | Scope | AC | Status | Commit |
|------|-------|----|--------|--------|
| T1 | Remove Claude across shared/main/preload/renderer + delete adapter | AC-002, AC-003 | todo | — |
| T2 | Move config file under `.lingo` | AC-001 | todo | — |
| T3 | Tombstone in ConfigShape + `removeModel` + `setModels` filter | AC-007, AC-008 (supports AC-006) | todo | — |
| T4 | `settings:delete-model` IPC contract | AC-006, AC-007, AC-008, AC-009 | todo | — |
| T5 | Collapsible provider + models sections | AC-004, AC-005, AC-010 | todo | — |
| T6 | Inline 2-step delete in the model row | AC-006, AC-010 | todo | — |

## Notes

(filled in as tasks complete)
