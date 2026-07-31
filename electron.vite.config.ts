import { resolve } from 'node:path'
import { defineConfig } from 'electron-vite'
import vue from '@vitejs/plugin-vue'

const shared = resolve('src/shared')

export default defineConfig({
  main: {
    resolve: { alias: { '@shared': shared } },
    build: {
      rollupOptions: { input: { index: resolve('src/main/index.ts') } },
    },
  },
  preload: {
    resolve: { alias: { '@shared': shared } },
    build: {
      // Two preload entries: the main window's `index` and the popup's dedicated,
      // least-privilege `popup` bridge (security.md invariant 2).
      rollupOptions: { input: { index: resolve('src/preload/index.ts'), popup: resolve('src/preload/popup.ts') } },
    },
  },
  renderer: {
    root: 'src/renderer',
    resolve: {
      alias: {
        '@': resolve('src/renderer/src'),
        '@shared': shared,
      },
    },
    build: {
      // Multi-entry: the main app and the standalone result popup window.
      rollupOptions: {
        input: { index: resolve('src/renderer/index.html'), popup: resolve('src/renderer/popup.html') },
      },
    },
    plugins: [vue()],
  },
})
