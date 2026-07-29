import type { TranslateRequest } from '@shared/ipc'

// Thin wrappers over the preload bridge. Views/composables/stores depend on
// THESE, never on window.api directly, and never on fetch/ipcRenderer.
export const api = {
  translate: (req: TranslateRequest) => window.api.translate(req),
  getSettings: () => window.api.getSettings(),
  setApiKey: (key: string) => window.api.setApiKey(key),
}
