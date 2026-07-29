<script setup lang="ts">
import { onMounted, reactive } from 'vue'
import { Trash2 } from 'lucide-vue-next'
import { PROVIDER_OPTIONS } from '@shared/providers'
import type { Provider } from '@shared/providers'
import { useSettingsStore } from '@/stores/settings.store'

const settings = useSettingsStore()
const draftKeys = reactive<Record<Provider, string>>({ gemini: '', claude: '', openai: '' })

onMounted(() => settings.refresh())

function metadataFor(provider: Provider) {
  return settings.providers.find((p) => p.provider === provider)
}

async function onAddKey(provider: Provider): Promise<void> {
  if (draftKeys[provider].trim().length === 0) return
  const ok = await settings.addKey(provider, draftKeys[provider])
  if (ok) draftKeys[provider] = '' // never keep the key in renderer state longer than needed
}

function onChangeActive(event: Event): void {
  void settings.setActiveProvider((event.target as HTMLSelectElement).value as Provider)
}
</script>

<template>
  <div class="mx-auto flex max-w-xl flex-col gap-4">
    <h1 class="text-lg font-semibold">
      Settings
    </h1>

    <section class="flex flex-col gap-2 rounded-md border border-border p-4">
      <label class="text-sm font-medium">Active provider</label>
      <p class="text-xs text-muted">
        Translations use the first key of the active provider. Keys are stored locally by the
        app's main process and never sent to the UI.
      </p>
      <select
        :value="settings.activeProvider"
        class="rounded-md border border-border bg-surface px-2 py-1 text-sm"
        @change="onChangeActive"
      >
        <option
          v-for="p in PROVIDER_OPTIONS"
          :key="p.id"
          :value="p.id"
        >
          {{ p.label }}
        </option>
      </select>
    </section>

    <section
      v-for="p in PROVIDER_OPTIONS"
      :key="p.id"
      class="flex flex-col gap-2 rounded-md border border-border p-4"
    >
      <div class="flex items-center justify-between">
        <label class="text-sm font-medium">{{ p.label }} keys</label>
        <span class="text-xs text-muted">{{ metadataFor(p.id)?.keyCount ?? 0 }} configured</span>
      </div>

      <ul
        v-if="(metadataFor(p.id)?.keyCount ?? 0) > 0"
        class="flex flex-col gap-1"
      >
        <li
          v-for="k in metadataFor(p.id)?.keys"
          :key="k.index"
          class="flex items-center justify-between rounded-md border border-border px-3 py-1.5 text-sm"
        >
          <span>{{ k.label }}</span>
          <button
            :disabled="settings.saving"
            class="text-danger disabled:opacity-50"
            :aria-label="`Remove ${k.label}`"
            @click="settings.removeKey(p.id, k.index)"
          >
            <Trash2 :size="16" />
          </button>
        </li>
      </ul>

      <div class="flex items-center gap-2">
        <input
          v-model="draftKeys[p.id]"
          type="password"
          placeholder="Paste an API key…"
          class="flex-1 rounded-md border border-border bg-surface px-3 py-1.5 text-sm outline-none focus:ring-2 focus:ring-primary"
        >
        <button
          :disabled="settings.saving || draftKeys[p.id].trim().length === 0"
          class="rounded-md bg-primary px-4 py-1.5 text-sm font-medium text-white disabled:opacity-50"
          @click="onAddKey(p.id)"
        >
          Add
        </button>
      </div>
    </section>

    <p
      v-if="settings.error"
      class="text-sm text-danger"
    >
      {{ settings.error }}
    </p>
  </div>
</template>
