<script setup lang="ts">
import type { GrammarIssue, GrammarResult } from '@shared/ipc'
import { COPY } from '@/lib/copy'

// Presentational only — renders the grammar issues and emits apply intents.
// Never uses v-html/innerHTML; provider text is rendered as text (AC-057,
// invariant 8). Styling via Tailwind tokens, no hardcoded hex (AC-058).
interface IssueState {
  issue: GrammarIssue
  present: boolean // whether the segment is still in the box (drives Apply disable, D2)
}

defineProps<{
  result: GrammarResult | null
  error: string | null
  issueStates: readonly IssueState[]
}>()

const emit = defineEmits<{
  'apply-all': []
  'apply-one': [issue: GrammarIssue]
}>()
</script>

<template>
  <p
    v-if="error"
    class="rounded-md border border-border p-3 text-sm text-danger"
  >
    {{ error }}
  </p>

  <div
    v-else-if="result"
    class="flex flex-col gap-2 rounded-md border border-border bg-surface p-3"
  >
    <div class="flex items-center justify-between gap-2">
      <span class="text-sm font-medium">{{ COPY.grammar.heading }}</span>
      <button
        class="rounded-md bg-primary px-3 py-1 text-xs font-medium text-white"
        @click="emit('apply-all')"
      >
        {{ COPY.grammar.applyAllButton }}
      </button>
    </div>

    <p
      v-if="issueStates.length === 0"
      class="text-sm text-muted"
    >
      {{ COPY.grammar.noIssues }}
    </p>

    <ul
      v-else
      class="flex flex-col gap-2"
    >
      <li
        v-for="(state, i) in issueStates"
        :key="i"
        class="flex flex-col gap-1 rounded-md border border-border p-2 text-sm"
      >
        <div class="flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <span class="text-xs text-muted">{{ COPY.grammar.segmentLabel }}:</span>
          <span class="line-through">{{ state.issue.segment }}</span>
          <span class="text-xs text-muted">{{ COPY.grammar.suggestionLabel }}:</span>
          <span class="font-medium text-primary">{{ state.issue.suggestion }}</span>
        </div>
        <p
          v-if="state.issue.explanation"
          class="text-xs text-muted"
        >
          {{ state.issue.explanation }}
        </p>
        <span
          v-if="state.issue.type"
          class="text-xs text-muted"
        >
          {{ COPY.grammar.typeLabel }}: {{ state.issue.type }}
        </span>
        <div class="flex items-center gap-2">
          <button
            :disabled="!state.present"
            class="rounded-md border border-border px-2 py-0.5 text-xs disabled:opacity-50"
            @click="emit('apply-one', state.issue)"
          >
            {{ COPY.grammar.applyOneButton }}
          </button>
          <span
            v-if="!state.present"
            class="text-xs text-muted"
          >
            {{ COPY.grammar.segmentMissing }}
          </span>
        </div>
      </li>
    </ul>
  </div>
</template>
