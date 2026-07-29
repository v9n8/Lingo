<script setup lang="ts">
import { onMounted, reactive } from 'vue'
import { LANGUAGES } from '@shared/types'
import { CONTEXTS, DEFAULT_CONTEXT, DEFAULT_TONE, TONES } from '@shared/providers'
import { useTranslate } from '@/composables/use-translate'
import { useSettingsStore } from '@/stores/settings.store'

const settings = useSettingsStore()
const { result, detectedLanguage, error, loading, translate } = useTranslate()

const form = reactive({ text: '', from: 'auto', to: 'vi', context: DEFAULT_CONTEXT, tone: DEFAULT_TONE })

onMounted(() => settings.refresh())

function onTranslate(): void {
  void translate({
    text: form.text,
    from: form.from,
    to: form.to,
    context: form.context,
    tone: form.tone,
  })
}
</script>

<template>
  <div class="mx-auto flex max-w-3xl flex-col gap-3">
    <div class="flex flex-wrap items-center gap-2">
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

      <select
        v-model="form.context"
        class="rounded-md border border-border bg-surface px-2 py-1 text-sm"
      >
        <option
          v-for="c in CONTEXTS"
          :key="c.id"
          :value="c.id"
        >
          {{ c.label }}
        </option>
      </select>
      <select
        v-model="form.tone"
        class="rounded-md border border-border bg-surface px-2 py-1 text-sm"
      >
        <option
          v-for="t in TONES"
          :key="t.id"
          :value="t.id"
        >
          {{ t.label }}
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
        v-if="!settings.hasActiveKey"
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
      class="flex flex-col gap-1"
    >
      <span
        v-if="detectedLanguage"
        class="text-xs text-muted"
      >
        Detected source language: {{ detectedLanguage }}
      </span>
      <div class="min-h-24 whitespace-pre-wrap rounded-md border border-border bg-surface p-3 text-sm">
        {{ result }}
      </div>
    </div>
  </div>
</template>
