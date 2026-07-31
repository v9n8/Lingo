<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { ImagePlus, Trash2 } from 'lucide-vue-next'
import { LANGUAGES } from '@shared/types'
import { CONTEXTS, DEFAULT_CONTEXT, DEFAULT_MODELS, DEFAULT_TONE, PROVIDER_OPTIONS, TONES } from '@shared/providers'
import type { Provider } from '@shared/providers'
import { useImageTranslate } from '@/composables/use-image-translate'
import type { ImageBatchItem, ImageRunParams } from '@/composables/use-image-translate'
import { useSettingsStore } from '@/stores/settings.store'
import { COPY, contextLabel, toneLabel } from '@/lib/copy'
import ImageOverlay from '@/components/ImageOverlay.vue'

const settings = useSettingsStore()
const img = useImageTranslate()
const fileInput = ref<HTMLInputElement | null>(null)

const form = reactive<ImageRunParams>({
  from: 'auto',
  to: 'vi',
  context: DEFAULT_CONTEXT,
  tone: DEFAULT_TONE,
  provider: 'gemini' as Provider,
  model: DEFAULT_MODELS.gemini,
})

onMounted(async () => {
  await settings.refresh()
  form.provider = settings.activeProvider
  form.context = settings.defaultContext
  form.tone = settings.defaultTone
  form.model = settings.defaultModelFor(form.provider)
})

watch(
  () => form.provider,
  (provider) => {
    form.model = settings.defaultModelFor(provider)
  },
)

const modelOptions = computed(() => {
  const enabled = settings.enabledModelsFor(form.provider)
  if (enabled.length > 0) return enabled
  const fallback = DEFAULT_MODELS[form.provider]
  return [{ id: fallback, displayName: fallback, enabled: true }]
})

const canTranslate = computed(
  () => img.items.value.length > 0 && settings.hasKey(form.provider) && !img.running.value,
)

const STATUS_TEXT: Record<ImageBatchItem['status'], string> = {
  pending: COPY.image.statusPending,
  processing: COPY.image.statusProcessing,
  done: COPY.image.statusDone,
  error: COPY.image.statusError,
}

function onPick(): void {
  fileInput.value?.click()
}

function onFilesSelected(event: Event): void {
  const input = event.target as HTMLInputElement
  if (input.files) img.add(Array.from(input.files))
  input.value = '' // allow re-selecting the same file
}

function onDrop(event: DragEvent): void {
  const files = event.dataTransfer?.files
  if (files) img.add(Array.from(files))
}

function onTranslate(): void {
  void img.run({ ...form })
}

// Consent modal "agree": persist the flag, then resume the batch (AC-083).
async function onAgreeConsent(): Promise<void> {
  const ok = await settings.setConsent(true)
  img.needsConsent.value = false
  if (ok) void img.run({ ...form })
}
</script>

<template>
  <div class="mx-auto flex max-w-4xl flex-col gap-3">
    <h1 class="text-lg font-semibold">
      {{ COPY.image.title }}
    </h1>

    <div
      class="flex flex-col items-center justify-center gap-2 rounded-md border border-dashed border-border p-6 text-center"
      @dragover.prevent
      @drop.prevent="onDrop"
    >
      <ImagePlus
        :size="28"
        class="text-muted"
      />
      <p class="text-sm text-muted">
        {{ COPY.image.dropHint }}
      </p>
      <button
        class="rounded-md border border-border px-4 py-1.5 text-sm font-medium"
        @click="onPick"
      >
        {{ COPY.image.addButton }}
      </button>
      <input
        ref="fileInput"
        type="file"
        accept=".png,.jpg,.jpeg,.webp"
        multiple
        class="hidden"
        @change="onFilesSelected"
      >
      <span class="text-xs text-muted">{{ COPY.image.supportedHint }}</span>
    </div>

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

    <div class="flex flex-wrap items-center gap-3">
      <button
        :disabled="!canTranslate"
        class="rounded-md bg-primary px-4 py-1.5 text-sm font-medium text-white disabled:opacity-50"
        @click="onTranslate"
      >
        {{ img.running.value ? COPY.image.translatingButton : COPY.image.translateButton }}
      </button>
      <button
        v-if="img.items.value.length > 0"
        class="rounded-md border border-border px-4 py-1.5 text-sm"
        @click="img.reset()"
      >
        {{ COPY.image.clearButton }}
      </button>
      <RouterLink
        v-if="!settings.hasKey(form.provider)"
        to="/settings"
        class="text-sm text-danger"
      >
        {{ COPY.image.noKey }}
      </RouterLink>
    </div>

    <ul class="flex flex-col gap-3">
      <li
        v-for="item in img.items.value"
        :key="item.id"
        class="flex flex-col gap-2 rounded-md border border-border p-3"
      >
        <div class="flex items-center gap-2">
          <span class="min-w-0 flex-1 truncate text-sm font-medium">{{ item.name }}</span>
          <span
            class="text-xs"
            :class="item.status === 'error' ? 'text-danger' : 'text-muted'"
          >
            {{ STATUS_TEXT[item.status] }}
          </span>
          <button
            class="text-danger"
            :aria-label="COPY.image.removeLabel(item.name)"
            @click="img.remove(item.id)"
          >
            <Trash2 :size="14" />
          </button>
        </div>

        <p
          v-if="item.status === 'error' && item.error"
          class="text-sm text-danger"
        >
          {{ item.error }}
        </p>

        <template v-if="item.status === 'done'">
          <span
            v-if="item.detectedLanguage"
            class="text-xs text-muted"
          >
            {{ COPY.image.detectedLanguage(item.detectedLanguage) }}
          </span>
          <ImageOverlay
            :preview-url="item.previewUrl"
            :regions="item.regions"
          />
        </template>
      </li>
    </ul>

    <div
      v-if="img.needsConsent.value"
      class="fixed inset-0 z-10 flex items-center justify-center bg-black/40 p-4"
    >
      <div class="flex max-w-md flex-col gap-3 rounded-md border border-border bg-surface p-4">
        <h2 class="text-base font-semibold">
          {{ COPY.consent.title }}
        </h2>
        <p class="text-sm text-muted">
          {{ COPY.image.consentBody }}
        </p>
        <div class="flex items-center justify-end gap-2">
          <button
            class="rounded-md border border-border px-4 py-1.5 text-sm"
            @click="img.needsConsent.value = false"
          >
            {{ COPY.consent.cancelButton }}
          </button>
          <button
            class="rounded-md bg-primary px-4 py-1.5 text-sm font-medium text-white"
            @click="onAgreeConsent"
          >
            {{ COPY.consent.agreeButton }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
