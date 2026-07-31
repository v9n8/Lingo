/// <reference types="vite/client" />
import type { Api, PopupApi } from '@shared/ipc'

declare module '*.vue' {
  import type { DefineComponent } from 'vue'
  const component: DefineComponent<Record<string, unknown>, Record<string, unknown>, unknown>
  export default component
}

declare global {
  interface Window {
    // The allowlisted preload bridge — the main window's ONLY channel to main.
    api: Api
    // The dedicated least-privilege popup bridge (popup window only; invariant 2).
    popupApi: PopupApi
  }
}
