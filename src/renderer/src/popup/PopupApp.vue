<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { X } from 'lucide-vue-next'
import type { ErrorCode, PopupState } from '@shared/ipc'
import { COPY, ERROR_TEXT } from '@/lib/copy'

// The popup receives state over the dedicated popupApi bridge only (invariant 2).
// It renders plain text — never v-html — so translated/API content can't inject
// markup (invariant 8).
const state = ref<PopupState>({ status: 'loading' })

function close(): void {
  window.popupApi.closePopup()
}

function onKeydown(e: KeyboardEvent): void {
  if (e.key === 'Escape') close() // FR-H5 — Esc dismisses
}

let unsubscribe: (() => void) | null = null
onMounted(() => {
  unsubscribe = window.popupApi.onPopupState((next) => (state.value = next))
  window.addEventListener('keydown', onKeydown)
})
onUnmounted(() => {
  unsubscribe?.()
  window.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <div class="flex h-full flex-col gap-2 bg-surface p-3 text-foreground">
    <div class="flex items-start justify-between gap-2">
      <span class="text-xs font-medium text-muted">v9n8 Lingo</span>
      <button
        class="rounded-md p-0.5 text-muted hover:text-foreground"
        :aria-label="COPY.popup.closeLabel"
        @click="close"
      >
        <X :size="16" />
      </button>
    </div>

    <div class="flex-1 overflow-auto text-sm">
      <p
        v-if="state.status === 'loading'"
        class="text-muted"
      >
        {{ COPY.popup.loading }}
      </p>

      <template v-else-if="state.status === 'done'">
        <p class="whitespace-pre-wrap break-words">
          {{ state.translated }}
        </p>
        <p
          v-if="state.detectedLanguage"
          class="mt-2 text-xs text-muted"
        >
          {{ COPY.popup.detectedLanguage(state.detectedLanguage) }}
        </p>
      </template>

      <div
        v-else
        class="text-danger"
      >
        <p class="font-medium">
          {{ COPY.popup.errorHeading }}
        </p>
        <p class="mt-1 text-xs">
          {{ ERROR_TEXT[(state.code ?? 'TRANSLATE_FAILED') as ErrorCode] }}
        </p>
      </div>
    </div>
  </div>
</template>
