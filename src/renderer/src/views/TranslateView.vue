<script setup lang="ts">
import { computed, onMounted, reactive, watch } from 'vue'
import { LANGUAGES } from '@shared/types'
import { CONTEXTS, DEFAULT_CONTEXT, DEFAULT_MODELS, DEFAULT_TONE, PROVIDER_OPTIONS, TONES } from '@shared/providers'
import type { Provider } from '@shared/providers'
import { useTranslate } from '@/composables/use-translate'
import { useSettingsStore } from '@/stores/settings.store'
import { COPY, contextLabel, toneLabel } from '@/lib/copy'

const settings = useSettingsStore()
const { result, detectedLanguage, error, loading, translate } = useTranslate()

const form = reactive({
  text: '',
  from: 'auto',
  to: 'vi',
  context: DEFAULT_CONTEXT,
  tone: DEFAULT_TONE,
  provider: 'gemini' as Provider,
  model: DEFAULT_MODELS.gemini,
})

// Initialize the form from the user's saved defaults (FR-J4/J5/J6, AC-035/036).
onMounted(async () => {
  await settings.refresh()
  form.provider = settings.activeProvider
  form.context = settings.defaultContext
  form.tone = settings.defaultTone
  form.model = settings.defaultModelFor(form.provider)
})

// Changing the provider reloads the model list and its default (AC-036).
watch(
  () => form.provider,
  (provider) => {
    form.model = settings.defaultModelFor(provider)
  },
)

// Options for the model selector: the provider's enabled models, or the
// hardcoded fallback when the provider hasn't been synced yet (DJ6/AC-043).
const modelOptions = computed(() => {
  const enabled = settings.enabledModelsFor(form.provider)
  if (enabled.length > 0) return enabled
  const fallback = DEFAULT_MODELS[form.provider]
  return [{ id: fallback, displayName: fallback, enabled: true }]
})

const canTranslate = computed(() => settings.hasKey(form.provider) && form.text.trim().length > 0 && !loading.value)

function onTranslate(): void {
  void translate({
    text: form.text,
    from: form.from,
    to: form.to,
    context: form.context,
    tone: form.tone,
    provider: form.provider,
    model: form.model,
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
          {{ contextLabel(c) }}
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
          {{ toneLabel(t) }}
        </option>
      </select>
    </div>

    <div class="flex flex-wrap items-center gap-2">
      <label class="text-xs text-muted">{{ COPY.translate.providerLabel }}</label>
      <select
        v-model="form.provider"
        class="rounded-md border border-border bg-surface px-2 py-1 text-sm"
      >
        <option
          v-for="p in PROVIDER_OPTIONS"
          :key="p.id"
          :value="p.id"
        >
          {{ p.label }}
        </option>
      </select>

      <label class="text-xs text-muted">{{ COPY.translate.modelLabel }}</label>
      <select
        v-model="form.model"
        class="rounded-md border border-border bg-surface px-2 py-1 text-sm"
      >
        <option
          v-for="m in modelOptions"
          :key="m.id"
          :value="m.id"
        >
          {{ m.displayName }}
        </option>
      </select>
    </div>

    <textarea
      v-model="form.text"
      rows="6"
      :placeholder="COPY.translate.textPlaceholder"
      class="w-full resize-y rounded-md border border-border bg-surface p-3 text-sm outline-none focus:ring-2 focus:ring-primary"
    />

    <div class="flex items-center gap-3">
      <button
        :disabled="!canTranslate"
        class="rounded-md bg-primary px-4 py-1.5 text-sm font-medium text-white disabled:opacity-50"
        @click="onTranslate"
      >
        {{ loading ? COPY.translate.translatingButton : COPY.translate.translateButton }}
      </button>
      <RouterLink
        v-if="!settings.hasKey(form.provider)"
        to="/settings"
        class="text-sm text-danger"
      >
        {{ COPY.translate.noKey }}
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
        {{ COPY.translate.detectedLanguage(detectedLanguage) }}
      </span>
      <div class="min-h-24 whitespace-pre-wrap rounded-md border border-border bg-surface p-3 text-sm">
        {{ result }}
      </div>
    </div>
  </div>
</template>
