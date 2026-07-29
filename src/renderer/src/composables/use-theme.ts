import { ref } from 'vue'
import type { ThemeMode } from '@shared/types'

// Single source of theme truth for the renderer. Toggles the `dark` class on
// <html>; components must reference theme tokens, never hardcoded colors.
const STORAGE_KEY = 'v9n8lingo:theme'
const mode = ref<ThemeMode>('system')

function prefersDark(): boolean {
  return window.matchMedia('(prefers-color-scheme: dark)').matches
}

function apply(next: ThemeMode): void {
  const dark = next === 'dark' || (next === 'system' && prefersDark())
  document.documentElement.classList.toggle('dark', dark)
}

export function useTheme() {
  function init(): void {
    const saved = localStorage.getItem(STORAGE_KEY) as ThemeMode | null
    mode.value = saved ?? 'system'
    apply(mode.value)
  }

  function setMode(next: ThemeMode): void {
    mode.value = next
    localStorage.setItem(STORAGE_KEY, next)
    apply(next)
  }

  function toggle(): void {
    setMode(document.documentElement.classList.contains('dark') ? 'light' : 'dark')
  }

  return { mode, init, setMode, toggle }
}
