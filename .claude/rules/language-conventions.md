# Language Conventions

When to use each language.

## Conversation with the user

- **Mirror the user's language** — reply in whatever language they write in (this repo's default working language is Vietnamese).
- Keep one language per message; don't switch mid-message.

## Code & comments

| Where | Language |
|-------|----------|
| Variable / function / file / type names | **English** |
| Code comments, docstrings | **English** |
| TODO / FIXME / NOTE | English |
| Test descriptions | English |

## Git

| Field | Language |
|-------|----------|
| Branch name | **English** (kebab-case) |
| Commit subject | **English**, imperative |
| Commit body | English |
| PR title | **English** |
| PR body | English |

## User-facing output (in the app)

- UI strings are **not constrained to a fixed language** — v9n8Lingo is a translation/learning app. Until an i18n layer is chosen, default UI copy to **English** and keep it out of components where it would be duplicated.
- Do **not** hardcode strings that will need translating across many components — centralize reused copy (a constants module or the i18n catalog once it exists).
- **No hardcoded hex colors** in UI — use Tailwind tokens / the `useTheme()` composable.

## When unsure

- **Mirror the user** when talking to them.
- **English** for code / commits / technical docs.
- **English (or the i18n catalog)** for anything an end user reads in the app — never hardcoded ad-hoc across components.
