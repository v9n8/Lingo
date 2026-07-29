<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { Check } from 'lucide-vue-next'
import { useSettingsStore } from '@/stores/settings.store'

const settings = useSettingsStore()
const apiKey = ref('')
const saved = ref(false)

onMounted(() => settings.refresh())

async function onSave(): Promise<void> {
  saved.value = false
  const ok = await settings.saveApiKey(apiKey.value)
  if (ok) {
    apiKey.value = '' // never keep the key in renderer state longer than needed
    saved.value = true
  }
}
</script>

<template>
  <div class="mx-auto flex max-w-xl flex-col gap-4">
    <h1 class="text-lg font-semibold">
      Settings
    </h1>

    <section class="flex flex-col gap-2 rounded-md border border-border p-4">
      <label class="text-sm font-medium">Translate API key</label>
      <p class="text-xs text-muted">
        Stored locally by the app's main process ({{ 'config.json' }}) and never sent to the UI.
        Status:
        <span :class="settings.hasApiKey ? 'text-primary' : 'text-danger'">
          {{ settings.hasApiKey ? 'configured' : 'not set' }}
        </span>
      </p>
      <input
        v-model="apiKey"
        type="password"
        placeholder="Paste your API key…"
        class="rounded-md border border-border bg-surface px-3 py-1.5 text-sm outline-none focus:ring-2 focus:ring-primary"
      >
      <div class="flex items-center gap-3">
        <button
          :disabled="settings.saving || apiKey.trim().length === 0"
          class="rounded-md bg-primary px-4 py-1.5 text-sm font-medium text-white disabled:opacity-50"
          @click="onSave"
        >
          {{ settings.saving ? 'Saving…' : 'Save key' }}
        </button>
        <span
          v-if="saved"
          class="flex items-center gap-1 text-sm text-primary"
        >
          <Check :size="16" /> Saved
        </span>
        <span
          v-if="settings.error"
          class="text-sm text-danger"
        >{{ settings.error }}</span>
      </div>
    </section>
  </div>
</template>
