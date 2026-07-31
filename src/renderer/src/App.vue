<script setup lang="ts">
import { RouterLink, RouterView } from 'vue-router'
import { FileText, Image as ImageIcon, Languages, Mic, Settings as SettingsIcon, Sun, Moon } from 'lucide-vue-next'
import { useTheme } from '@/composables/use-theme'

const { toggle } = useTheme()
</script>

<template>
  <div class="flex h-full flex-col">
    <header class="flex items-center gap-2 border-b border-border px-4 py-2">
      <span class="mr-2 font-semibold">v9n8 Lingo</span>
      <RouterLink
        to="/"
        class="flex items-center gap-1 rounded-md px-2 py-1 text-sm text-muted hover:text-foreground"
        active-class="text-foreground"
      >
        <Languages :size="16" /> Translate
      </RouterLink>
      <RouterLink
        to="/document"
        class="flex items-center gap-1 rounded-md px-2 py-1 text-sm text-muted hover:text-foreground"
        active-class="text-foreground"
      >
        <FileText :size="16" /> Document
      </RouterLink>
      <RouterLink
        to="/image"
        class="flex items-center gap-1 rounded-md px-2 py-1 text-sm text-muted hover:text-foreground"
        active-class="text-foreground"
      >
        <ImageIcon :size="16" /> Image
      </RouterLink>
      <RouterLink
        to="/meeting"
        class="flex items-center gap-1 rounded-md px-2 py-1 text-sm text-muted hover:text-foreground"
        active-class="text-foreground"
      >
        <Mic :size="16" /> Meeting
      </RouterLink>
      <RouterLink
        to="/settings"
        class="flex items-center gap-1 rounded-md px-2 py-1 text-sm text-muted hover:text-foreground"
        active-class="text-foreground"
      >
        <SettingsIcon :size="16" /> Settings
      </RouterLink>
      <button
        class="ml-auto rounded-md p-1.5 text-muted hover:text-foreground"
        title="Toggle theme"
        @click="toggle"
      >
        <Sun
          :size="16"
          class="hidden dark:block"
        />
        <Moon
          :size="16"
          class="block dark:hidden"
        />
      </button>
    </header>

    <main class="min-h-0 flex-1 overflow-auto p-4">
      <RouterView />
    </main>
  </div>
</template>
