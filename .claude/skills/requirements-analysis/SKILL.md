---
name: requirements-analysis
description: "BA skill — structure and content of requirements.md. Defines FR/NFR/AC quality bar, trust-boundary notes, and checklists before approval."
---
# requirements-analysis

Used by BA. Output goes into `tasks/<slug>/requirements.md` (see `task-artifacts` for the template).

## Sections (in order)

1. **Context** — issue link, process(es) touched, trust-boundary note (what privileged work runs in main)
2. **Problem** — what user pain this addresses
3. **User Stories** — "As a `<role>`, I want `<action>` so that `<benefit>`."
4. **Functional Requirements** — FR-IDs
5. **Non-Functional Requirements** — NFR-IDs
6. **Acceptance Criteria** — AC-IDs (the source of truth for QA + CR)
7. **Out of scope** — explicit exclusions
8. **Open questions**

## AC quality bar

Every AC must be:

- **Testable** — pass/fail clear, no "looks good"
- **GIVEN-WHEN-THEN** structured
- **Verifiable in the running app** — via the UI + the IPC round-trip (or marked `MANUAL` with repro, e.g. needs a live translate API + real key)
- **Single concern** — one assertion per AC
- **Boundary-explicit** — if it touches fs / network / the API key, state that it happens in main behind validated IPC

Example:
```
AC-001: GIVEN the user has entered source text and picked a target language WHEN they click "Translate" THEN the renderer calls window.api.translate(), main validates the input and returns the translated text, and the result renders in the target panel.
AC-002: GIVEN no API key is configured WHEN the user clicks "Translate" THEN main returns error code MISSING_API_KEY and the UI shows a "set your API key" prompt (the key value is never shown or logged).
```

## Checklists before approval

**Security / trust boundary**
- [ ] No AC requires the API key (or any secret) to reach the renderer
- [ ] Any fs/network AC is performed in main behind validated IPC
- [ ] Any AC introducing an outbound request names the (allowlisted) host
- [ ] No AC requires disabling `contextIsolation`/`sandbox` or using `v-html`/`eval`

**Scope & data**
- [ ] There is no database — no AC assumes persisted learning data unless explicitly in scope
- [ ] Process(es) touched (main / preload / renderer / shared) listed
- [ ] Out-of-scope items captured

**UI**
- [ ] No AC mandates hardcoded colors (theming via `useTheme()`)
- [ ] Error states are specified (what the user sees on failure)

## Anti-pattern

- "User should be able to manage translations" — not testable, no AC-ID.
- "Make it fast" — no NFR threshold.
- "Store the history" — the app has no DB; either scope a persistence decision explicitly or drop it.

## Approval gate

Requirements are approved when:
1. User has reviewed each section
2. All AC-IDs are testable
3. Open questions are resolved or explicitly deferred
