---
name: solution-design
description: "TL skill — compare 2-3 implementation options with trade-offs and a recommendation. Used when there's a meaningful design choice within the plan."
---
# solution-design

Used by TL when a task has multiple viable implementations. Distinct from `architecture-design` (structure); this is about **how** within the structure.

## When to use

- 2+ ways to translate (external API vs a local method) with different trade-offs
- 2+ data-flow approaches (call-on-submit vs debounced live translate; optimistic UI)
- 2+ module boundaries (one big view vs split views; one service vs split services)

**Don't use** when:
- A rule / security invariant dictates the answer → follow it.
- Only one viable option exists → do it; note the rejection of alternatives in 1 line.

## Output format

```
## Decision: <one-line statement>

### Context
<problem + constraints>

### Options
#### A. <name>
- Sketch: <1-2 lines / pseudocode>
- Pros / Cons
- Effort: S/M/L
#### B. <name>
- ...

### Recommendation
<choice> because <key trade-off>.

### Risks
- ...
```

## v9n8Lingo trade-off factors

Always weigh:
- **Security surface** — does the design keep the secret in main, the preload an allowlist, IPC args validated, and outbound requests to an allowlisted host? Prefer the option with the smaller trust-boundary surface.
- **IPC contract stability** — does it keep `src/shared/` types + preload signatures stable, or force the renderer to churn?
- **Offline / no-key behavior** — what happens with no network or no API key? A clear error `code` beats a hang.
- **Bundle / startup** — heavy renderer deps hurt a desktop app's launch time.
- **Test surface** — a service free of Electron/IPC types is far easier to unit-test (Vitest).
- **Theming** — does it stay compatible with `useTheme()` (no hardcoded colors)?

## Anti-pattern

- "Use the most popular library" with no comparison.
- Options that differ only cosmetically.
- Recommendation contradicts the listed trade-offs.
- An option that weakens a security invariant "for simplicity".
