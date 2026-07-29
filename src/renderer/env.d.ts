/// <reference types="vite/client" />
import type { Api } from '@shared/ipc'

declare module '*.vue' {
  import type { DefineComponent } from 'vue'
  const component: DefineComponent<Record<string, unknown>, Record<string, unknown>, unknown>
  export default component
}

declare global {
  interface Window {
    // The allowlisted preload bridge — the renderer's ONLY channel to main.
    api: Api
  }
}
