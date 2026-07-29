<script setup lang="ts">
import { onMounted, reactive } from 'vue'
import { LANGUAGES } from '@shared/types'
import { useTranslate } from '@/composables/use-translate'
import { useSettingsStore } from '@/stores/settings.store'

const settings = useSettingsStore()
const { result, error, loading, translate } = useTranslate()

const form = reactive({ text: '', from: 'auto', to: 'en' })

onMounted(() => settings.refresh())

function onTranslate(): void {
  void translate({ text: form.text, from: form.from, to: form.to })
}
</script>

<template>
  <div class="mx-auto flex max-w-3xl flex-col gap-3">
    <div class="flex items-center gap-2">
      <select
        v-model="form.from"
        class="rounded-md border border-border bg-surface px-2 py-1 text-sm"
      >
        <option
          v-for="l in LANGUAGES"
          :key="l.code"
          :value="l.code"
        >
          {{ l.label }}
        </option>
      </select>
      <span class="text-muted">→</span>
      <select
        v-model="form.to"
        class="rounded-md border border-border bg-surface px-2 py-1 text-sm"
      >
        <option
          v-for="l in LANGUAGES.filter((x) => x.code !== 'auto')"
          :key="l.code"
          :value="l.code"
        >
          {{ l.label }}
        </option>
      </select>
    </div>

    <textarea
      v-model="form.text"
      rows="6"
      placeholder="Enter text to translate…"
      class="w-full resize-y rounded-md border border-border bg-surface p-3 text-sm outline-none focus:ring-2 focus:ring-primary"
    />

    <div class="flex items-center gap-3">
      <button
        :disabled="loading || form.text.trim().length === 0"
        class="rounded-md bg-primary px-4 py-1.5 text-sm font-medium text-white disabled:opacity-50"
        @click="onTranslate"
      >
        {{ loading ? 'Translating…' : 'Translate' }}
      </button>
      <RouterLink
        v-if="!settings.hasApiKey"
        to="/settings"
        class="text-sm text-danger"
      >
        No API key set — configure it in Settings.
      </RouterLink>
    </div>

    <p
      v-if="error"
      class="rounded-md border border-border p-3 text-sm text-danger"
    >
      {{ error }}
    </p>
    <div
      v-else-if="result"
      class="min-h-24 whitespace-pre-wrap rounded-md border border-border bg-surface p-3 text-sm"
    >
      {{ result }}
    </div>
  </div>
</template>
