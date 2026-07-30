<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { Trash2 } from 'lucide-vue-next'
import { LANGUAGES } from '@shared/types'
import { CONTEXTS, DEFAULT_CONTEXT, DEFAULT_MODELS, DEFAULT_TONE, PROVIDER_OPTIONS, TONES } from '@shared/providers'
import type { Provider } from '@shared/providers'
import { useDocumentTranslate } from '@/composables/use-document-translate'
import { useSettingsStore } from '@/stores/settings.store'
import { COPY, contextLabel, toneLabel } from '@/lib/copy'

const settings = useSettingsStore()
const doc = useDocumentTranslate()

const form = reactive({
  from: 'auto',
  to: 'vi',
  context: DEFAULT_CONTEXT,
  tone: DEFAULT_TONE,
  provider: 'gemini' as Provider,
  model: DEFAULT_MODELS.gemini,
})

const glossaryDraft = ref('')

onMounted(async () => {
  await settings.refresh()
  await settings.loadGlossary()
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
  () => doc.picked.value !== null && settings.hasKey(form.provider) && !doc.loading.value,
)

function buildRequest(): { token: string } & typeof form {
  return { token: doc.picked.value?.token ?? '', ...form }
}

function onTranslate(): void {
  if (doc.picked.value === null) return
  void doc.translate(buildRequest())
}

// Consent modal "agree": persist the flag, then retry the same translation (AC-070).
async function onAgreeConsent(): Promise<void> {
  const ok = await settings.setConsent(true)
  doc.needsConsent.value = false
  if (ok && doc.picked.value !== null) void doc.translate(buildRequest())
}

function onSave(): void {
  const suggested = doc.picked.value ? doc.picked.value.name : undefined
  void doc.save(doc.result.value, suggested)
}

async function onAddGlossaryTerm(): Promise<void> {
  const term = glossaryDraft.value.trim()
  if (term.length === 0) return
  const ok = await settings.addGlossaryTerm(term)
  if (ok) glossaryDraft.value = ''
}
</script>

<template>
  <div class="mx-auto flex max-w-3xl flex-col gap-3">
    <h1 class="text-lg font-semibold">
      {{ COPY.document.title }}
    </h1>

    <div class="flex flex-wrap items-center gap-2">
      <button
        :disabled="doc.picking.value"
        class="rounded-md border border-border px-4 py-1.5 text-sm font-medium disabled:opacity-50"
        @click="doc.pick()"
      >
        {{ COPY.document.pickButton }}
      </button>
      <span
        v-if="doc.picked.value"
        class="text-sm text-muted"
      >
        {{ COPY.document.pickedName(doc.picked.value.name) }}
        ({{ COPY.document.sizeLabel(Math.ceil(doc.picked.value.sizeBytes / 1024)) }})
      </span>
      <span
        v-else
        class="text-xs text-muted"
      >{{ COPY.document.supportedHint }}</span>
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

    <section class="flex flex-col gap-2 rounded-md border border-border p-3">
      <label class="text-sm font-medium">{{ COPY.glossaryEditor.heading }}</label>
      <p class="text-xs text-muted">
        {{ COPY.glossaryEditor.hint }}
      </p>
      <div class="flex items-center gap-2">
        <input
          v-model="glossaryDraft"
          :placeholder="COPY.glossaryEditor.addPlaceholder"
          class="flex-1 rounded-md border border-border bg-surface px-3 py-1.5 text-sm outline-none focus:ring-2 focus:ring-primary"
          @keyup.enter="onAddGlossaryTerm"
        >
        <button
          :disabled="glossaryDraft.trim().length === 0"
          class="rounded-md bg-primary px-4 py-1.5 text-sm font-medium text-white disabled:opacity-50"
          @click="onAddGlossaryTerm"
        >
          {{ COPY.glossaryEditor.addButton }}
        </button>
      </div>
      <ul
        v-if="settings.glossary.length > 0"
        class="flex flex-wrap gap-1"
      >
        <li
          v-for="term in settings.glossary"
          :key="term"
          class="flex items-center gap-1 rounded-md border border-border px-2 py-1 text-xs"
        >
          <span>{{ term }}</span>
          <button
            class="text-danger"
            :aria-label="COPY.glossaryEditor.removeLabel(term)"
            @click="settings.removeGlossaryTerm(term)"
          >
            <Trash2 :size="12" />
          </button>
        </li>
      </ul>
      <p
        v-else
        class="text-xs text-muted"
      >
        {{ COPY.glossaryEditor.empty }}
      </p>
    </section>

    <div class="flex flex-wrap items-center gap-3">
      <button
        :disabled="!canTranslate"
        class="rounded-md bg-primary px-4 py-1.5 text-sm font-medium text-white disabled:opacity-50"
        @click="onTranslate"
      >
        {{ doc.loading.value ? COPY.document.translatingButton : COPY.document.translateButton }}
      </button>
      <RouterLink
        v-if="!settings.hasKey(form.provider)"
        to="/settings"
        class="text-sm text-danger"
      >
        {{ COPY.document.noKey }}
      </RouterLink>
    </div>

    <p
      v-if="doc.error.value"
      class="rounded-md border border-border p-3 text-sm text-danger"
    >
      {{ doc.error.value }}
    </p>

    <div
      v-if="doc.result.value"
      class="flex flex-col gap-1"
    >
      <div class="flex items-center justify-between">
        <span class="text-sm font-medium">{{ COPY.document.resultHeading }}</span>
        <span class="text-xs text-muted">{{ COPY.document.chunkCount(doc.chunkCount.value) }}</span>
      </div>
      <!-- Plain-text render only — never v-html/innerHTML with document content (invariant 8, NFR-C7). -->
      <pre class="max-h-96 overflow-auto whitespace-pre-wrap rounded-md border border-border bg-surface p-3 text-sm">{{ doc.result.value }}</pre>
      <div class="flex items-center gap-3">
        <button
          class="rounded-md border border-border px-4 py-1.5 text-sm font-medium"
          @click="onSave"
        >
          {{ COPY.document.saveButton }}
        </button>
        <span
          v-if="doc.savedName.value"
          class="text-xs text-muted"
        >{{ COPY.document.saved(doc.savedName.value) }}</span>
      </div>
    </div>

    <div
      v-if="doc.needsConsent.value"
      class="fixed inset-0 z-10 flex items-center justify-center bg-black/40 p-4"
    >
      <div class="flex max-w-md flex-col gap-3 rounded-md border border-border bg-surface p-4">
        <h2 class="text-base font-semibold">
          {{ COPY.consent.title }}
        </h2>
        <p class="text-sm text-muted">
          {{ COPY.consent.body }}
        </p>
        <div class="flex items-center justify-end gap-2">
          <button
            class="rounded-md border border-border px-4 py-1.5 text-sm"
            @click="doc.needsConsent.value = false"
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
