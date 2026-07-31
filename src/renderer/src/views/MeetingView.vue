<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { Pin, PinOff, Pencil } from 'lucide-vue-next'
import { LANGUAGES } from '@shared/types'
import type { MeetingSession } from '@shared/ipc'
import { useMeetingSessions } from '@/composables/use-meeting-sessions'
import { COPY } from '@/lib/copy'

const meeting = useMeetingSessions()

const renamingId = ref<string | null>(null)
const renameDraft = ref('')
const exportTo = ref('vi')

// 'auto' is a translate source only — never a report target language.
const exportLanguages = LANGUAGES.filter((l) => l.code !== 'auto')

onMounted(() => {
  void meeting.refresh()
})

function startRename(session: MeetingSession): void {
  renamingId.value = session.id
  renameDraft.value = session.title
}

async function confirmRename(id: string): Promise<void> {
  const title = renameDraft.value.trim()
  if (title.length > 0) await meeting.rename(id, title)
  renamingId.value = null
}

function togglePin(session: MeetingSession): void {
  void meeting.pin(session.id, !session.pinned)
}

function onExport(): void {
  const current = meeting.selected.value
  if (current) void meeting.exportReport(current.id, exportTo.value)
}
</script>

<template>
  <div class="mx-auto flex max-w-4xl flex-col gap-4">
    <h1 class="text-lg font-semibold">
      {{ COPY.meeting.title }}
    </h1>

    <p
      v-if="meeting.error.value"
      class="rounded-md border border-border bg-surface px-3 py-2 text-sm text-muted"
    >
      {{ meeting.error.value }}
    </p>

    <div class="grid grid-cols-1 gap-4 md:grid-cols-[18rem_1fr]">
      <!-- Session list -->
      <section class="flex flex-col gap-2">
        <h2 class="text-sm font-medium">
          {{ COPY.meeting.listHeading }}
        </h2>
        <p
          v-if="meeting.sessions.value.length === 0"
          class="text-xs text-muted"
        >
          {{ COPY.meeting.empty }}
        </p>
        <ul class="flex flex-col gap-1">
          <li
            v-for="s in meeting.sessions.value"
            :key="s.id"
            class="flex items-center gap-2 rounded-md border border-border px-2 py-1.5"
          >
            <button
              class="flex-1 truncate text-left text-sm hover:text-foreground"
              :class="meeting.selected.value?.id === s.id ? 'text-foreground' : 'text-muted'"
              @click="meeting.select(s.id)"
            >
              <template v-if="renamingId === s.id">
                <input
                  v-model="renameDraft"
                  :placeholder="COPY.meeting.renamePlaceholder"
                  class="w-full rounded-md border border-border bg-surface px-2 py-1 text-sm outline-none focus:ring-2 focus:ring-primary"
                  @keyup.enter="confirmRename(s.id)"
                  @click.stop
                >
              </template>
              <template v-else>
                {{ s.title }}
              </template>
            </button>
            <button
              v-if="renamingId === s.id"
              class="rounded-md border border-border px-2 py-1 text-xs"
              @click="confirmRename(s.id)"
            >
              {{ COPY.meeting.saveButton }}
            </button>
            <button
              v-else
              class="rounded-md p-1 text-muted hover:text-foreground"
              :title="COPY.meeting.renameLabel"
              @click="startRename(s)"
            >
              <Pencil :size="14" />
            </button>
            <button
              class="rounded-md p-1 text-muted hover:text-foreground"
              :title="s.pinned ? COPY.meeting.unpinLabel : COPY.meeting.pinLabel"
              @click="togglePin(s)"
            >
              <PinOff
                v-if="s.pinned"
                :size="14"
              />
              <Pin
                v-else
                :size="14"
              />
            </button>
          </li>
        </ul>
      </section>

      <!-- Session detail -->
      <section class="flex min-w-0 flex-col gap-3">
        <p
          v-if="!meeting.selected.value"
          class="text-sm text-muted"
        >
          {{ COPY.meeting.noSelection }}
        </p>
        <template v-else>
          <div>
            <h2 class="text-sm font-medium">
              {{ COPY.meeting.summaryHeading }}
            </h2>
            <!-- Plain-text render only — no v-html with STT/translated content (AC-100). -->
            <p class="whitespace-pre-wrap text-sm text-muted">
              {{ meeting.selected.value.summary || COPY.meeting.noSummary }}
            </p>
          </div>

          <div>
            <h2 class="text-sm font-medium">
              {{ COPY.meeting.transcriptHeading }}
            </h2>
            <ul class="mt-1 flex flex-col gap-2">
              <li
                v-for="(line, i) in meeting.selected.value.lines"
                :key="i"
                class="rounded-md border border-border px-3 py-2 text-sm"
              >
                <span class="text-xs font-medium text-muted">
                  {{ line.speaker || COPY.meeting.speakerFallback }}
                </span>
                <p class="whitespace-pre-wrap">
                  {{ line.sourceText }}
                </p>
                <p class="whitespace-pre-wrap text-muted">
                  {{ line.translatedText }}
                </p>
              </li>
            </ul>
          </div>

          <div class="flex flex-col gap-2 rounded-md border border-border p-3">
            <h2 class="text-sm font-medium">
              {{ COPY.meeting.exportHeading }}
            </h2>
            <div class="flex flex-wrap items-center gap-2">
              <label class="text-sm text-muted">{{ COPY.meeting.exportLangLabel }}</label>
              <select
                v-model="exportTo"
                class="rounded-md border border-border bg-surface px-2 py-1 text-sm"
              >
                <option
                  v-for="l in exportLanguages"
                  :key="l.code"
                  :value="l.code"
                >
                  {{ l.label }}
                </option>
              </select>
              <button
                class="rounded-md border border-border px-4 py-1.5 text-sm font-medium"
                @click="onExport"
              >
                {{ COPY.meeting.exportButton }}
              </button>
            </div>
            <p
              v-if="meeting.exportedName.value"
              class="text-sm text-muted"
            >
              {{ COPY.meeting.exported(meeting.exportedName.value) }}
            </p>
            <p
              v-if="meeting.needsConsent.value"
              class="text-sm text-muted"
            >
              {{ COPY.meeting.consentHint }}
            </p>
          </div>
        </template>
      </section>
    </div>
  </div>
</template>
