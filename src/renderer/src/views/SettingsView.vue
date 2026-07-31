<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { ChevronDown, ChevronRight, Trash2 } from 'lucide-vue-next'
import { CONTEXTS, PROVIDER_OPTIONS, TONES } from '@shared/providers'
import type { ContextId, Provider, ToneId } from '@shared/providers'
import type { ErrorCode } from '@shared/ipc'
import { LANGUAGES } from '@shared/types'
import { useSettingsStore } from '@/stores/settings.store'
import { COPY, ERROR_TEXT, contextLabel, toneLabel } from '@/lib/copy'

const settings = useSettingsStore()
const draftKeys = reactive<Record<Provider, string>>({ gemini: '', openai: '' })

// Expand/collapse is local UI state only — default collapsed, never persisted
// (NFR-5, AC-004): it resets on restart by design.
const providerExpanded = reactive<Record<Provider, boolean>>({ gemini: false, openai: false })
const modelsExpanded = reactive<Record<Provider, boolean>>({ gemini: false, openai: false })

function toggleProvider(provider: Provider): void {
  providerExpanded[provider] = !providerExpanded[provider]
}

function toggleModels(provider: Provider): void {
  modelsExpanded[provider] = !modelsExpanded[provider]
}

// Inline 2-step delete: the model whose row is in confirm state, keyed
// `${provider}:${modelId}`. null = no row confirming (FR-6).
const confirmingDelete = ref<string | null>(null)
const deleteKey = (provider: Provider, modelId: string): string => `${provider}:${modelId}`

function startDelete(provider: Provider, modelId: string): void {
  confirmingDelete.value = deleteKey(provider, modelId)
}

function cancelDelete(): void {
  confirmingDelete.value = null
}

async function confirmDelete(provider: Provider, modelId: string): Promise<void> {
  await settings.deleteModel(provider, modelId)
  confirmingDelete.value = null
}

// Target can't be "detect" — that only makes sense as a source.
const targetLanguages = computed(() => LANGUAGES.filter((l) => l.code !== 'auto'))

onMounted(() => settings.refresh())

const errorText = computed(() => (settings.error ? ERROR_TEXT[settings.error as ErrorCode] : ''))

async function onAddKey(provider: Provider): Promise<void> {
  if (draftKeys[provider].trim().length === 0) return
  const ok = await settings.addKey(provider, draftKeys[provider])
  if (ok) draftKeys[provider] = '' // never keep the key in renderer state longer than needed
}

function onChangeDefaultProvider(event: Event): void {
  void settings.setActiveProvider((event.target as HTMLSelectElement).value as Provider)
}

function onChangeDefaultContext(event: Event): void {
  void settings.setDefaults((event.target as HTMLSelectElement).value as ContextId, settings.defaultTone)
}

function onChangeDefaultTone(event: Event): void {
  void settings.setDefaults(settings.defaultContext, (event.target as HTMLSelectElement).value as ToneId)
}

function onToggleModel(provider: Provider, modelId: string, event: Event): void {
  void settings.setModelEnabled(provider, modelId, (event.target as HTMLInputElement).checked)
}

function onChangeDefaultModel(provider: Provider, event: Event): void {
  const value = (event.target as HTMLSelectElement).value
  if (value.length > 0) void settings.setDefaultModel(provider, value)
}

function onToggleConsent(event: Event): void {
  void settings.setConsent((event.target as HTMLInputElement).checked)
}

// Record-a-shortcut: enter recording mode, then translate the next real key
// combo into an Electron accelerator. Main re-validates it (invariant 3) — the
// renderer only proposes a string.
const recording = ref(false)
const MODIFIER_KEYS = ['Control', 'Shift', 'Alt', 'Meta']

function normalizeKey(key: string): string | null {
  if (key.length === 1 && /[a-z0-9]/i.test(key)) return key.toUpperCase()
  if (/^F([1-9]|1[0-9]|2[0-4])$/.test(key)) return key
  const named: Record<string, string> = {
    ' ': 'Space',
    Enter: 'Return',
    Tab: 'Tab',
    Escape: 'Escape',
    ArrowUp: 'Up',
    ArrowDown: 'Down',
    ArrowLeft: 'Left',
    ArrowRight: 'Right',
  }
  return named[key] ?? null
}

function startRecording(): void {
  recording.value = true
}

function onShortcutKeydown(event: KeyboardEvent): void {
  if (!recording.value) return
  event.preventDefault()
  if (MODIFIER_KEYS.includes(event.key)) return // wait for the non-modifier key
  const mods: string[] = []
  if (event.ctrlKey) mods.push('Control')
  if (event.metaKey) mods.push('Command')
  if (event.altKey) mods.push('Alt')
  if (event.shiftKey) mods.push('Shift')
  const main = normalizeKey(event.key)
  recording.value = false
  if (mods.length === 0 || !main) return // an accelerator needs a modifier + key
  void settings.setSelectionShortcut([...mods, main].join('+'))
}

function onChangeSelectionFrom(event: Event): void {
  void settings.setSelectionLangs((event.target as HTMLSelectElement).value, settings.selectionTo)
}

function onChangeSelectionTo(event: Event): void {
  void settings.setSelectionLangs(settings.selectionFrom, (event.target as HTMLSelectElement).value)
}
</script>

<template>
  <div class="mx-auto flex max-w-xl flex-col gap-4">
    <h1 class="text-lg font-semibold">
      {{ COPY.settings.title }}
    </h1>

    <section class="flex flex-col gap-3 rounded-md border border-border p-4">
      <label class="text-sm font-medium">{{ COPY.settings.defaultsHeading }}</label>
      <p class="text-xs text-muted">
        {{ COPY.settings.defaultProviderHint }}
      </p>

      <label class="text-xs font-medium text-muted">{{ COPY.settings.defaultProviderLabel }}</label>
      <select
        :value="settings.activeProvider"
        class="rounded-md border border-border bg-surface px-2 py-1 text-sm"
        @change="onChangeDefaultProvider"
      >
        <option
          v-for="p in PROVIDER_OPTIONS"
          :key="p.id"
          :value="p.id"
        >
          {{ p.label }}
        </option>
      </select>

      <label class="text-xs font-medium text-muted">{{ COPY.settings.defaultContextLabel }}</label>
      <select
        :value="settings.defaultContext"
        class="rounded-md border border-border bg-surface px-2 py-1 text-sm"
        @change="onChangeDefaultContext"
      >
        <option
          v-for="c in CONTEXTS"
          :key="c.id"
          :value="c.id"
        >
          {{ contextLabel(c) }}
        </option>
      </select>

      <label class="text-xs font-medium text-muted">{{ COPY.settings.defaultToneLabel }}</label>
      <select
        :value="settings.defaultTone"
        class="rounded-md border border-border bg-surface px-2 py-1 text-sm"
        @change="onChangeDefaultTone"
      >
        <option
          v-for="t in TONES"
          :key="t.id"
          :value="t.id"
        >
          {{ toneLabel(t) }}
        </option>
      </select>
    </section>

    <section class="flex flex-col gap-2 rounded-md border border-border p-4">
      <label class="flex items-center gap-2 text-sm font-medium">
        <input
          type="checkbox"
          :checked="settings.consentCloud"
          @change="onToggleConsent"
        >
        {{ COPY.consent.settingsLabel }}
      </label>
      <p class="text-xs text-muted">
        {{ COPY.consent.settingsHint }}
      </p>
    </section>

    <section class="flex flex-col gap-3 rounded-md border border-border p-4">
      <label class="text-sm font-medium">{{ COPY.settings.selectionHeading }}</label>
      <p class="text-xs text-muted">
        {{ COPY.settings.selectionHint }}
      </p>

      <label class="text-xs font-medium text-muted">{{ COPY.settings.shortcutLabel }}</label>
      <div class="flex items-center gap-2">
        <code class="rounded-md border border-border bg-surface px-2 py-1 text-sm">{{ settings.selectionShortcut }}</code>
        <button
          class="rounded-md border border-border px-3 py-1 text-sm disabled:opacity-50"
          :disabled="settings.saving"
          @click="startRecording"
          @keydown="onShortcutKeydown"
        >
          {{ recording ? COPY.settings.recordingButton : COPY.settings.recordButton }}
        </button>
      </div>

      <label class="text-xs font-medium text-muted">{{ COPY.settings.selectionFromLabel }}</label>
      <select
        :value="settings.selectionFrom"
        class="rounded-md border border-border bg-surface px-2 py-1 text-sm"
        @change="onChangeSelectionFrom"
      >
        <option
          v-for="l in LANGUAGES"
          :key="l.code"
          :value="l.code"
        >
          {{ l.label }}
        </option>
      </select>

      <label class="text-xs font-medium text-muted">{{ COPY.settings.selectionToLabel }}</label>
      <select
        :value="settings.selectionTo"
        class="rounded-md border border-border bg-surface px-2 py-1 text-sm"
        @change="onChangeSelectionTo"
      >
        <option
          v-for="l in targetLanguages"
          :key="l.code"
          :value="l.code"
        >
          {{ l.label }}
        </option>
      </select>

      <p
        v-if="!settings.consentCloud"
        class="text-xs text-danger"
      >
        {{ COPY.settings.selectionConsentHint }}
      </p>
    </section>

    <section
      v-for="p in PROVIDER_OPTIONS"
      :key="p.id"
      class="flex flex-col gap-3 rounded-md border border-border p-4"
    >
      <button
        class="flex items-center justify-between gap-2 text-left"
        :aria-expanded="providerExpanded[p.id]"
        :aria-label="COPY.settings.toggleProviderLabel(p.label)"
        @click="toggleProvider(p.id)"
      >
        <span class="flex items-center gap-2 text-sm font-medium">
          <ChevronDown
            v-if="providerExpanded[p.id]"
            :size="16"
            class="text-muted"
          />
          <ChevronRight
            v-else
            :size="16"
            class="text-muted"
          />
          {{ p.label }} — {{ COPY.settings.keysSuffix }}
        </span>
        <span class="text-xs text-muted">{{ COPY.settings.keysConfigured(settings.metadataFor(p.id)?.keyCount ?? 0) }}</span>
      </button>

      <div
        v-show="providerExpanded[p.id]"
        class="flex flex-col gap-3"
      >
        <ul
          v-if="(settings.metadataFor(p.id)?.keyCount ?? 0) > 0"
          class="flex flex-col gap-1"
        >
          <li
            v-for="k in settings.metadataFor(p.id)?.keys"
            :key="k.index"
            class="flex items-center justify-between rounded-md border border-border px-3 py-1.5 text-sm"
          >
            <span>{{ k.label }}</span>
            <button
              :disabled="settings.saving"
              class="text-danger disabled:opacity-50"
              :aria-label="COPY.settings.removeKeyLabel(k.label)"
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
            :placeholder="COPY.settings.addKeyPlaceholder"
            class="flex-1 rounded-md border border-border bg-surface px-3 py-1.5 text-sm outline-none focus:ring-2 focus:ring-primary"
          >
          <button
            :disabled="settings.saving || draftKeys[p.id].trim().length === 0"
            class="rounded-md bg-primary px-4 py-1.5 text-sm font-medium text-white disabled:opacity-50"
            @click="onAddKey(p.id)"
          >
            {{ COPY.settings.addButton }}
          </button>
        </div>
      </div>

      <div class="flex items-center justify-between gap-2 border-t border-border pt-3">
        <button
          class="flex items-center gap-2 text-left text-sm font-medium"
          :aria-expanded="modelsExpanded[p.id]"
          :aria-label="COPY.settings.toggleModelsLabel"
          @click="toggleModels(p.id)"
        >
          <ChevronDown
            v-if="modelsExpanded[p.id]"
            :size="16"
            class="text-muted"
          />
          <ChevronRight
            v-else
            :size="16"
            class="text-muted"
          />
          {{ COPY.settings.modelsHeading }}
        </button>
        <button
          :disabled="settings.syncing[p.id] || !settings.hasKey(p.id)"
          class="rounded-md border border-border px-3 py-1 text-sm disabled:opacity-50"
          @click="settings.syncModels(p.id)"
        >
          {{ settings.syncing[p.id] ? COPY.settings.syncingButton : COPY.settings.syncButton }}
        </button>
      </div>

      <div
        v-show="modelsExpanded[p.id]"
        class="flex flex-col gap-3"
      >
        <p
          v-if="!settings.hasKey(p.id)"
          class="text-xs text-muted"
        >
          {{ COPY.settings.needKeyToSync }}
        </p>
        <p
          v-else-if="(settings.metadataFor(p.id)?.models.length ?? 0) === 0"
          class="text-xs text-muted"
        >
          {{ COPY.settings.noModels }}
        </p>

        <ul
          v-if="(settings.metadataFor(p.id)?.models.length ?? 0) > 0"
          class="flex flex-col gap-1"
        >
          <li
            v-for="m in settings.metadataFor(p.id)?.models"
            :key="m.id"
            class="flex items-center gap-2 rounded-md border border-border px-3 py-1.5 text-sm"
          >
            <input
              :id="`${p.id}-${m.id}`"
              type="checkbox"
              :checked="m.enabled"
              :disabled="settings.saving"
              @change="onToggleModel(p.id, m.id, $event)"
            >
            <label
              :for="`${p.id}-${m.id}`"
              class="flex-1 truncate"
            >{{ m.displayName }}</label>
            <template v-if="confirmingDelete === `${p.id}:${m.id}`">
              <span class="text-xs text-muted">{{ COPY.settings.deleteModelConfirm }}</span>
              <button
                :disabled="settings.saving"
                class="rounded-md border border-danger px-2 py-0.5 text-xs text-danger disabled:opacity-50"
                @click="confirmDelete(p.id, m.id)"
              >
                {{ COPY.settings.deleteConfirmButton }}
              </button>
              <button
                class="rounded-md border border-border px-2 py-0.5 text-xs text-muted"
                @click="cancelDelete"
              >
                {{ COPY.settings.deleteCancelButton }}
              </button>
            </template>
            <button
              v-else
              :disabled="settings.saving"
              class="text-danger disabled:opacity-50"
              :aria-label="COPY.settings.deleteModelLabel(m.displayName)"
              @click="startDelete(p.id, m.id)"
            >
              <Trash2 :size="16" />
            </button>
          </li>
        </ul>

        <template v-if="settings.enabledModelsFor(p.id).length > 0">
          <label class="text-xs font-medium text-muted">{{ COPY.settings.defaultModelLabel }}</label>
          <select
            :value="settings.metadataFor(p.id)?.defaultModel ?? ''"
            class="rounded-md border border-border bg-surface px-2 py-1 text-sm"
            @change="onChangeDefaultModel(p.id, $event)"
          >
            <option value="">
              {{ COPY.settings.noDefaultOption }}
            </option>
            <option
              v-for="m in settings.enabledModelsFor(p.id)"
              :key="m.id"
              :value="m.id"
            >
              {{ m.displayName }}
            </option>
          </select>
        </template>
      </div>
    </section>

    <p
      v-if="errorText"
      class="text-sm text-danger"
    >
      {{ errorText }}
    </p>
  </div>
</template>
