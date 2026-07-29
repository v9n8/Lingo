---
name: code-review
description: "CR skill — heuristics, severity rubric, and review checklist for v9n8Lingo diffs (Electron: Vue renderer + Node main + preload/shared)."
---
# code-review

Used by the CR agent (and the `/code-review` skill). Severity rubric, mandatory checks, and the output table format. Reviews all three processes.

## Severity rubric

| Severity | Description | Action |
|---|---|---|
| **block** | Broken security invariant (secret reaching renderer, unvalidated IPC arg, `contextIsolation`/`sandbox` off, raw `ipcRenderer` exposed, path traversal, SSRF, `eval`/untrusted `v-html`), broken AC, broken build, committed secret/config file | Verdict = CHANGES_NEEDED |
| **major** | Layering violation, error leaking a stack trace/path across IPC, missing input validation, untested AC | CHANGES_NEEDED |
| **minor** | Naming inconsistency, dead code, unclear comment, hardcoded hex color | Note, can defer |
| **nit** | Style preference (within ESLint / Prettier defaults) | Suggestion only |

## Mandatory checks

### Security invariants (the 8 — `security.md`)
- [ ] `BrowserWindow`: `contextIsolation: true`, `sandbox: true`, `nodeIntegration: false`
- [ ] Preload exposes only named, allowlisted methods — no raw `ipcRenderer`, no generic `invoke`
- [ ] Every `ipcMain.handle` validates its args (type/shape/range/path) before use
- [ ] API key stays in main — never crosses IPC, never in the renderer bundle/DOM/logs
- [ ] fs paths derived from renderer input are confined to an allowed base dir (no `..` escape)
- [ ] Navigation locked (`will-navigate`/`setWindowOpenHandler`) + CSP present
- [ ] Outbound requests go only to the allowlisted host (no renderer-controlled URL)
- [ ] No `eval`/`new Function`; no `v-html`/`innerHTML` with untrusted content

### Layering — renderer
- [ ] No `fetch` / `ipcRenderer` / Node APIs outside the preload bridge
- [ ] Logic in composables/Pinia stores; components presentational
- [ ] No hardcoded hex colors (Tailwind / `useTheme()`)
- [ ] No `any` (or `// any: <reason>` justified)

### Layering — main
- [ ] IPC handlers hold no business rules — validate + delegate to a service
- [ ] Services hold no Electron/IPC types (`ipcMain`, `BrowserWindow`, `event`)
- [ ] Only adapters touch the network / fs

### Errors & contract
- [ ] Main returns `{ ok: false, error: { code, message } }`; no stack trace/path across IPC
- [ ] Renderer switches on `code`, not the message string
- [ ] Shared types live in `src/shared/`; channel names not duplicated as literals

### Git hygiene
- [ ] Conventional Commits + issue ref where relevant
- [ ] No `Co-Authored-By` trailer; no `--no-verify`

### Comment discipline (minor)
- [ ] No redundant "what" comments; comments explain non-obvious **why** only
- [ ] Comments short and in English; no commented-out code

### AC coverage
- [ ] Every AC-ID in `requirements.md` is satisfied by code in the diff
- [ ] QA's `test-checklist.md` matches the diff (no claimed-but-missing functionality)

## Output table

```markdown
| Severity | File:line | Issue | Suggested fix |
|---|---|---|---|
| block | src/main/ipc/translate.ts:12 | request used without validation | add a type guard; reject with INVALID_INPUT |
| major | src/renderer/src/views/Translate.vue:42 | direct fetch bypasses preload | call window.api.translate |
| minor | src/renderer/src/components/Btn.vue:8 | hardcoded #3b82f6 | use a theme token |
```

## Review workflow

1. Read all artifacts (req/plan/break/test).
2. Read the full diff (`git diff origin/main...HEAD`). No skimming.
3. Map each changed file → plan task. Flag unmapped changes.
4. Run mandatory checks across all three processes.
5. Run verification: `pnpm typecheck && pnpm lint && pnpm test && pnpm build`.
6. Write `review.md` with verdict.

## Verdict rules

- **APPROVED** — zero block/major findings, all checks pass.
- **CHANGES_NEEDED** — any block, OR ≥2 major, OR an AC gap.
