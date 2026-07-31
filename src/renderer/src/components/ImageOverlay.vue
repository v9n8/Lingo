<script setup lang="ts">
import { computed } from 'vue'
import type { ImageBBox, ImageTextRegion } from '@shared/ipc'
import { COPY } from '@/lib/copy'

// Renders an image with its translated text regions. When a region carries a
// valid normalized bbox it is drawn as a positioned overlay; regions without a
// bbox fall back to a paired source→translation list (OQ-B1). Hovering a region
// reveals its ORIGINAL text (AC-078). All OCR/translation text is rendered as
// plain text — never v-html/innerHTML (invariant 8, AC-079).
const props = defineProps<{ previewUrl: string; regions: ImageTextRegion[] }>()

const positioned = computed(() =>
  props.regions.flatMap((region) => (region.bbox ? [{ region, bbox: region.bbox }] : [])),
)
const listed = computed(() => props.regions.filter((r) => r.bbox === null))

function boxStyle(bbox: ImageBBox): Record<string, string> {
  return {
    left: `${bbox.x * 100}%`,
    top: `${bbox.y * 100}%`,
    width: `${bbox.w * 100}%`,
    height: `${bbox.h * 100}%`,
  }
}
</script>

<template>
  <div class="flex flex-col gap-3 md:flex-row md:items-start">
    <div class="relative inline-block max-w-full">
      <img
        :src="previewUrl"
        alt=""
        class="max-h-[70vh] w-auto rounded-md border border-border"
      >
      <div
        v-for="(p, idx) in positioned"
        :key="idx"
        class="group absolute"
        :style="boxStyle(p.bbox)"
      >
        <div
          class="flex h-full w-full items-center justify-center overflow-hidden rounded-sm border border-primary bg-surface/85 px-1 text-center text-xs text-foreground"
        >
          {{ p.region.translatedText }}
        </div>
        <div
          class="pointer-events-none absolute bottom-full left-0 z-10 mb-1 hidden max-w-xs whitespace-pre-wrap rounded-md border border-border bg-surface p-2 text-xs text-foreground shadow-lg group-hover:block"
        >
          {{ p.region.sourceText }}
        </div>
      </div>
    </div>

    <div class="flex min-w-0 flex-1 flex-col gap-2">
      <p class="text-xs text-muted">
        {{ COPY.image.sourceHint }}
      </p>
      <ul
        v-if="listed.length > 0"
        class="flex flex-col gap-2"
      >
        <li
          v-for="(r, idx) in listed"
          :key="idx"
          class="group flex flex-col gap-0.5 rounded-md border border-border p-2"
        >
          <span class="text-sm text-foreground">{{ r.translatedText }}</span>
          <span class="hidden text-xs text-muted group-hover:block">{{ r.sourceText }}</span>
        </li>
      </ul>
      <p
        v-else-if="positioned.length === 0"
        class="text-sm text-muted"
      >
        {{ COPY.image.noRegions }}
      </p>
    </div>
  </div>
</template>
