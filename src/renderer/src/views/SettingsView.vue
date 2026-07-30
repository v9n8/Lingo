<script setup lang="ts">
import { computed, onMounted, reactive } from 'vue'
import { Trash2 } from 'lucide-vue-next'
import { CONTEXTS, PROVIDER_OPTIONS, TONES } from '@shared/providers'
import type { ContextId, Provider, ToneId } from '@shared/providers'
import type { ErrorCode } from '@shared/ipc'
import { useSettingsStore } from '@/stores/settings.store'
import { COPY, ERROR_TEXT, contextLabel, toneLabel } from '@/lib/copy'

const settings = useSettingsStore()
const draftKeys = reactive<Record<Provider, string>>({ gemini: '', claude: '', openai: '' })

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

    <section
      v-for="p in PROVIDER_OPTIONS"
      :key="p.id"
      class="flex flex-col gap-3 rounded-md border border-border p-4"
    >
      <div class="flex items-center justify-between">
        <label class="text-sm font-medium">{{ p.label }} — {{ COPY.settings.keysSuffix }}</label>
        <span class="text-xs text-muted">{{ COPY.settings.keysConfigured(settings.metadataFor(p.id)?.keyCount ?? 0) }}</span>
      </div>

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

      <div class="flex items-center justify-between border-t border-border pt-3">
        <label class="text-sm font-medium">{{ COPY.settings.modelsHeading }}</label>
        <button
          :disabled="settings.syncing[p.id] || !settings.hasKey(p.id)"
          class="rounded-md border border-border px-3 py-1 text-sm disabled:opacity-50"
          @click="settings.syncModels(p.id)"
        >
          {{ settings.syncing[p.id] ? COPY.settings.syncingButton : COPY.settings.syncButton }}
        </button>
      </div>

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
    </section>

    <p
      v-if="errorText"
      class="text-sm text-danger"
    >
      {{ errorText }}
    </p>
  </div>
</template>
