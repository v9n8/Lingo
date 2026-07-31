import { join } from 'node:path'
import { shell } from 'electron'
import type { BrowserWindow, WebPreferences } from 'electron'

// Shared window hardening (security.md invariants 1 & 6). Both the main window
// and the popup go through these helpers so the 8 invariants cannot drift
// between windows (AC-087). Extracted from createWindow.

/** The locked-down webPreferences every window must use. `preloadFile` is relative to out/main. */
export function hardenedWebPreferences(preloadFile: string): WebPreferences {
  return {
    preload: join(__dirname, preloadFile),
    contextIsolation: true, // invariant 1
    sandbox: true,
    nodeIntegration: false,
  }
}

/**
 * Per-window navigation lockdown (invariant 6): external links open in the OS
 * browser, never inside the app shell; off-origin full-page navigations are
 * blocked. Only local app content (file:// or the dev server) may load.
 */
export function harden(win: BrowserWindow): void {
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) void shell.openExternal(url)
    return { action: 'deny' }
  })
  win.webContents.on('will-navigate', (e, url) => {
    const devUrl = process.env['ELECTRON_RENDERER_URL']
    const isInternal = url.startsWith('file://') || (devUrl ? url.startsWith(devUrl) : false)
    if (!isInternal) e.preventDefault()
  })
}
