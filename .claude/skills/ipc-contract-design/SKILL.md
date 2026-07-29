---
name: ipc-contract-design
description: "TL skill — define the IPC contract as a shared channel name + request/response types, exposed via a named preload method and validated in a main handler, so the renderer doesn't churn."
---
# ipc-contract-design

Used by TL. The contract between renderer and main is a **channel name + its request/response types in `src/shared/`**. The renderer consumes it through a single **named preload method**; main **validates** the request before doing privileged work. Get the contract stable early so views and services don't churn.

## Contract rules

1. **The channel name + typed request/response IS the contract.** Declare both in `src/shared/ipc.ts` / `types.ts` — the single source of truth for both processes.
2. **One named preload method per operation.** Expose `window.api.translate(req)` — never a generic `invoke(channel, ...args)` and never raw `ipcRenderer`.
3. **Validate in main.** The handler treats the request as hostile: check type, shape, range, and path safety before calling the service.
4. **Structured result, never throw across IPC.** Return `{ ok: true, data }` or `{ ok: false, error: { code, message } }`. `code` is a stable machine string the renderer switches on (e.g. `MISSING_API_KEY`, `TRANSLATE_FAILED`, `INVALID_INPUT`). Never let a raw exception, stack trace, or path cross the boundary.
5. **No `any`.** Model uncertain fields explicitly.
6. **Secret stays in main.** The response never contains the API key.

## File layout

```
src/shared/
├── ipc.ts        ← channel names + request/response types (the contract)
└── types.ts      ← shared domain types

src/main/
├── ipc/translate.ts     ← ipcMain.handle — validate + delegate
├── services/translate.ts← business rules (no Electron/IPC types)
└── adapters/translate-api.ts ← outbound call to the allowlisted host

src/preload/index.ts      ← contextBridge: window.api.translate(req)
```

## Contract example (shared)

```ts
// src/shared/ipc.ts
export const IPC = {
  translateRun: 'translate:run',
} as const;

export interface TranslateRequest { text: string; from: string; to: string }
export interface TranslateData { translated: string }
export type Result<T> =
  | { ok: true; data: T }
  | { ok: false; error: { code: string; message: string } };
```

## Main handler (validates)

```ts
// src/main/ipc/translate.ts
import { ipcMain } from 'electron';
import { IPC, type TranslateRequest, type Result, type TranslateData } from '../../shared/ipc';
import { translate } from '../services/translate';

ipcMain.handle(IPC.translateRun, async (_e, req: unknown): Promise<Result<TranslateData>> => {
  if (!isTranslateRequest(req)) {
    return { ok: false, error: { code: 'INVALID_INPUT', message: 'Malformed request' } };
  }
  return translate(req); // service returns the Result envelope; never throws across IPC
});

function isTranslateRequest(x: unknown): x is TranslateRequest {
  return !!x && typeof x === 'object'
    && typeof (x as any).text === 'string' && (x as any).text.length <= 5000
    && typeof (x as any).from === 'string' && typeof (x as any).to === 'string';
}
```

## Preload (allowlist)

```ts
// src/preload/index.ts
import { contextBridge, ipcRenderer } from 'electron';
import { IPC, type TranslateRequest } from '../shared/ipc';

contextBridge.exposeInMainWorld('api', {
  translate: (req: TranslateRequest) => ipcRenderer.invoke(IPC.translateRun, req),
});
// Expose ONE named method per operation. Never expose ipcRenderer or a generic invoke.
```

## Renderer (stable interface)

```ts
// src/renderer/src/lib/translate.ts
import type { TranslateRequest } from '@shared/ipc';
export const runTranslate = (req: TranslateRequest) => window.api.translate(req);
// Views/composables depend on this; they never call ipcRenderer or fetch.
```

## Anti-patterns

❌ Exposing raw `ipcRenderer` or a generic `invoke(channel, ...args)` through preload.
❌ A handler that trusts the request without validating type/shape/range/path.
❌ Throwing across IPC instead of returning `{ ok: false, error }`.
❌ Putting the API key (or a stack trace / path) in the response.
❌ The renderer calling `fetch` / `ipcRenderer` directly instead of `window.api.*`.
