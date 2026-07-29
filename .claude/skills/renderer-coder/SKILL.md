---
name: renderer-coder
description: "Patterns for the Vue 3 renderer — views/composables/Pinia stores, the preload bridge (window.api), Tailwind + useTheme() theming, no fetch/Node in the renderer."
---
# renderer-coder

Used by Dev for files under `src/renderer/`. See `.claude/rules/architecture.md` for layering and `security.md` for the invariants.

## Stack baseline

- Vue **3** Composition API, `<script setup lang="ts">`, TypeScript strict — **no `any`**
- Vite + Tailwind + `useTheme()` composable; icons via **lucide-vue-next**
- State: **Pinia** stores; routing: **Vue Router**
- Data/privileged ops **only** through the preload bridge `window.api.*` — never `fetch`, `ipcRenderer`, or Node APIs

## Layering

```
src/renderer/src/
├── views/<Name>.vue        ← screen composition (no business logic)
├── composables/use-x.ts    ← feature/UI logic — call window.api, hold local state
├── stores/x.store.ts       ← Pinia — shared client state
├── lib/x.ts                ← thin wrappers over window.api.*
├── components/             ← shared presentational components
└── router/                 ← Vue Router
```

- **Business logic in composables / stores, never in components.** Components render props + emit events + call a composable.
- The renderer is **untrusted** — it never holds the API key, never reaches the network directly.

## Calling main (the preload bridge)

```ts
// src/renderer/src/lib/translate.ts
import type { TranslateRequest } from '@shared/ipc';
export const runTranslate = (req: TranslateRequest) => window.api.translate(req);
```

```ts
// src/renderer/src/composables/use-translate.ts
import { ref } from 'vue';
import { runTranslate } from '@/lib/translate';
import type { TranslateRequest } from '@shared/ipc';

export function useTranslate() {
  const result = ref('');
  const error = ref<string | null>(null);
  const loading = ref(false);

  async function translate(req: TranslateRequest) {
    loading.value = true;
    error.value = null;
    const res = await runTranslate(req);
    loading.value = false;
    if (res.ok) result.value = res.data.translated;
    else error.value = mapError(res.error.code); // switch on code, not message
  }

  return { result, error, loading, translate };
}
```

Never call `fetch`/axios/`ipcRenderer` from a component or composable — always go through `window.api.*`.

## Component

```vue
<!-- src/renderer/src/views/Translate.vue -->
<script setup lang="ts">
import { ref } from 'vue';
import { useTranslate } from '@/composables/use-translate';
const { result, error, loading, translate } = useTranslate();
const text = ref('');
</script>

<template>
  <textarea v-model="text" class="rounded-md border bg-surface text-foreground" />
  <button :disabled="loading" @click="translate({ text, from: 'auto', to: 'en' })">Translate</button>
  <p v-if="error" class="text-danger">{{ error }}</p>
  <p v-else>{{ result }}</p>
</template>
```

## Theming — no hardcoded hex

- Use Tailwind tokens / the `useTheme()` composable for every color. **Never** hardcode `#rrggbb` in a component or a `style`.
- Keep light/dark consistent by referencing theme tokens (e.g. `bg-surface`, `text-foreground`) rather than raw palette values.

## Security (renderer side)

- Never render untrusted HTML: no `v-html` / `innerHTML` with user- or API-derived content.
- Never reference the API key or any secret in renderer code.
- Treat everything from `window.api.*` as data to display, not code to execute.

## Anti-patterns

❌ `fetch`/axios/`ipcRenderer`/Node in a component or composable — use `window.api.*`.
❌ Business logic in a `.vue` component — move it to a composable/store.
❌ Hardcoded hex colors — use Tailwind tokens / `useTheme()`.
❌ `any` / untyped props/emits.
❌ `v-html` with untrusted content.
