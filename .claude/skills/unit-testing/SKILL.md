---
name: unit-testing
description: "Unit testing patterns for v9n8Lingo — Vitest across main services, IPC validation, composables/stores, with focus on business rules, input validation, and error paths."
---
# unit-testing

Used by Dev (writing tests) and QA (verifying coverage). Test runner: **Vitest** via `pnpm test`.

## What to test

Priority order:

1. **Main services / pure functions** — highest ROI. Translate logic, error mapping, config loading. Kept free of Electron/IPC types → easy to test.
2. **IPC input validation** — the type guards that reject malformed/oversized/path-traversal payloads.
3. **Path confinement** — the helper that rejects `..`/absolute escapes.
4. **Composables / stores (renderer)** — success and error paths (mock `window.api`).
5. **Components with logic** — conditional rendering, event handlers (Vue Test Utils).

**Don't test:** pure presentational components, third-party behavior, Electron/Vue itself.

## Main service — business rule + error path

```ts
// src/main/services/translate.test.ts
import { describe, it, expect, vi } from 'vitest';
import { translate } from './translate';

vi.mock('../config/api-key', () => ({ loadApiKey: () => '' }));

describe('translate', () => {
  it('returns MISSING_API_KEY when no key is configured', async () => {
    const res = await translate({ text: 'hi', from: 'auto', to: 'en' });
    expect(res).toEqual({ ok: false, error: { code: 'MISSING_API_KEY', message: expect.any(String) } });
  });
});
```

## IPC validation — rejects hostile input

```ts
import { isTranslateRequest } from './translate';
it('rejects oversized text', () => {
  expect(isTranslateRequest({ text: 'x'.repeat(5001), from: 'a', to: 'b' })).toBe(false);
});
it('rejects a non-object payload', () => {
  expect(isTranslateRequest('nope')).toBe(false);
});
```

## Path confinement

```ts
import { safeConfigPath } from '../config/paths';
it('rejects traversal', () => {
  expect(() => safeConfigPath('/app/config', '../secret')).toThrow();
});
```

## Composable — mock the preload bridge

```ts
// src/renderer/src/composables/use-translate.test.ts
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { useTranslate } from './use-translate';

beforeEach(() => {
  (globalThis as any).window = { api: { translate: vi.fn() } };
});

it('surfaces an error code as a user message', async () => {
  window.api.translate = async () => ({ ok: false, error: { code: 'TRANSLATE_FAILED', message: '' } });
  const { error, translate } = useTranslate();
  await translate({ text: 'hi', from: 'auto', to: 'en' });
  expect(error.value).toBeTruthy();
});
```

## Conventions

- Co-locate `*.test.ts` next to the source.
- Each test asserts **one** behavior — keep narrow.
- Cover error paths and the security-relevant guards (input validation, path confinement, secret never returned).
- Never depend on test execution order.

## Verification gate

Tests count for QA only when:
- They run in `pnpm test`
- They pass on CI
- They cover at least one AC-ID (referenced in the test name or a comment)
