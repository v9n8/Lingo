import type { TranslateRequest } from '@shared/ipc'
import type { Provider } from '@shared/providers'

// Thin wrappers over the preload bridge. Views/composables/stores depend on
// THESE, never on window.api directly, and never on fetch/ipcRenderer.
export const api = {
  translate: (req: TranslateRequest) => window.api.translate(req),
  getSettings: () => window.api.getSettings(),
  addKey: (provider: Provider, key: string) => window.api.addKey(provider, key),
  removeKey: (provider: Provider, index: number) => window.api.removeKey(provider, index),
  setActiveProvider: (provider: Provider) => window.api.setActiveProvider(provider),
}
