---
name: main-process-coder
description: "Patterns for the Electron main + preload — IPC handlers, services/adapters layering, input validation, secret/config handling, the preload allowlist, security hardening."
---
# main-process-coder

Used by Dev for files under `src/main/` and `src/preload/`. See `.claude/rules/architecture.md` and `security.md`.

## Stack baseline

- Electron main process (Node); preload via `contextBridge`
- Layering: `ipc/` (validate + delegate) → `services/` (rules, no Electron types) → `adapters/` (fs / network)
- Holds the API key (read from the config file); does all fs + network
- Lint/typecheck/test: `pnpm lint` + `pnpm typecheck` + `pnpm test` (Vitest)

## Layering (hard rules)

```
src/main/
├── ipc/          # ipcMain.handle — validate args, call a service
├── services/     # business rules; NO ipcMain/BrowserWindow/event types
├── adapters/     # the ONLY layer touching network / fs
└── config/       # api-key config loader
```

- IPC handlers depend on services, services on adapters. Never skip a layer.
- No network/fs call outside `adapters/`.
- No Electron/IPC types (`ipcMain`, `BrowserWindow`, `event`) inside `services/` — keeps them unit-testable.

## Window hardening (invariants 1, 6)

```ts
// src/main/index.ts
const win = new BrowserWindow({
  webPreferences: {
    preload: join(__dirname, '../preload/index.js'),
    contextIsolation: true,
    sandbox: true,
    nodeIntegration: false,
  },
});
win.webContents.setWindowOpenHandler(({ url }) => {
  shell.openExternal(url);          // external links → OS browser, never in-app
  return { action: 'deny' };
});
win.webContents.on('will-navigate', (e, url) => {
  if (!isLocalAppUrl(url)) e.preventDefault();
});
// Ship a strict CSP (no unsafe-inline/eval; connect-src = allowlisted translate host).
```

## Preload allowlist (invariant 2)

```ts
// src/preload/index.ts
import { contextBridge, ipcRenderer } from 'electron';
import { IPC, type TranslateRequest } from '../shared/ipc';

contextBridge.exposeInMainWorld('api', {
  translate: (req: TranslateRequest) => ipcRenderer.invoke(IPC.translateRun, req),
  getSettings: () => ipcRenderer.invoke(IPC.settingsGet),
});
// ONE named method per operation. Never expose ipcRenderer or a generic invoke.
```

## IPC handler — validate every arg (invariant 3)

```ts
// src/main/ipc/translate.ts
import { ipcMain } from 'electron';
import { IPC, type TranslateRequest, type Result, type TranslateData } from '../../shared/ipc';
import { translate } from '../services/translate';

ipcMain.handle(IPC.translateRun, async (_e, req: unknown): Promise<Result<TranslateData>> => {
  if (!isTranslateRequest(req)) {
    return { ok: false, error: { code: 'INVALID_INPUT', message: 'Malformed request' } };
  }
  return translate(req);
});

function isTranslateRequest(x: unknown): x is TranslateRequest {
  return !!x && typeof x === 'object'
    && typeof (x as any).text === 'string' && (x as any).text.length > 0 && (x as any).text.length <= 5000
    && typeof (x as any).from === 'string' && typeof (x as any).to === 'string';
}
```

## Service — rules, structured result (no throw across IPC)

```ts
// src/main/services/translate.ts
import { loadApiKey } from '../config/api-key';
import { callTranslateApi } from '../adapters/translate-api';
import type { TranslateRequest, Result, TranslateData } from '../../shared/ipc';

export async function translate(req: TranslateRequest): Promise<Result<TranslateData>> {
  const key = loadApiKey();
  if (!key) return { ok: false, error: { code: 'MISSING_API_KEY', message: 'No API key configured' } };
  try {
    const translated = await callTranslateApi(req, key); // adapter → allowlisted host only
    return { ok: true, data: { translated } };
  } catch {
    // Don't leak the cause/stack across IPC.
    return { ok: false, error: { code: 'TRANSLATE_FAILED', message: 'Translation failed' } };
  }
}
```

## Secret & config (invariant 4)

- The API key lives in a local config `.json` read by main (`src/main/config/`). It never crosses IPC and never appears in a response, log, or the renderer bundle.
- `safeStorage` is available as a hardening option; the current design keeps the key in a gitignored file.
- Never hardcode the key; use `{{TRANSLATE_API_KEY}}` when documenting.

## Path confinement (invariant 5)

```ts
import { resolve, relative, isAbsolute } from 'node:path';
function safeConfigPath(base: string, name: string): string {
  const p = resolve(base, name);
  const rel = relative(base, p);
  if (rel.startsWith('..') || isAbsolute(rel)) throw new Error('path escapes base');
  return p;
}
```

## Networking (invariant 7)

- Outbound requests live in `adapters/`, target only the **allowlisted host**. Never fetch a URL derived from renderer input.

## Anti-patterns

❌ Business logic or a network/fs call in an IPC handler.
❌ Electron/IPC types inside `services/`.
❌ Using an IPC arg without validating it.
❌ Exposing `ipcRenderer` / a generic `invoke` through preload.
❌ Passing the API key to the renderer, hardcoding it, or logging it.
❌ Disabling `contextIsolation`/`sandbox` or enabling `nodeIntegration`.
❌ Fetching a renderer-supplied URL, or reading a renderer-supplied path without confinement.
❌ Throwing across IPC instead of returning `{ ok: false, error }`.
