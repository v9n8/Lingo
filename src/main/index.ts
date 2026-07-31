import { join } from 'node:path'
import { app, ipcMain, session, BrowserWindow, globalShortcut } from 'electron'
import { electronApp, is, optimizer } from '@electron-toolkit/utils'
import { POPUP_CLOSE } from '@shared/popup-ipc'
import { registerIpc } from './ipc'
import { ensureLingoRoot } from './config/lingo-store'
import { harden, hardenedWebPreferences } from './window'
import { registerSelectionShortcut } from './shortcut'
import { closePopup } from './popup-window'
import { getSelectionShortcut } from './config/key-store'

/**
 * Content-Security-Policy. Production is strict (no unsafe-inline/eval).
 * `connect-src 'self'` is deliberate (plan Q5=A, AC-030): every provider call
 * goes through main's Node fetch, gated by ALLOWED_ORIGINS (invariant 7), so
 * the renderer never reaches a provider host directly. Adding provider hosts
 * here would only widen the renderer's reach and weaken the trust boundary.
 * Dev relaxes just enough for Vite HMR (inline styles + ws). See invariant 6.
 */
function contentSecurityPolicy(): string {
  const base = [
    "default-src 'self'",
    "img-src 'self' data:",
    "font-src 'self' data:",
    "object-src 'none'",
    "base-uri 'none'",
    "frame-ancestors 'none'",
  ]
  if (is.dev) {
    base.push("script-src 'self' 'unsafe-inline'")
    base.push("style-src 'self' 'unsafe-inline'")
    base.push("connect-src 'self' ws:")
  } else {
    base.push("script-src 'self'")
    base.push("style-src 'self' 'unsafe-inline'") // Vue scoped styles inject <style>
    base.push("connect-src 'self'")
  }
  return base.join('; ')
}

function createWindow(): void {
  const win = new BrowserWindow({
    width: 1100,
    height: 720,
    minWidth: 840,
    minHeight: 560,
    show: false,
    autoHideMenuBar: true,
    title: 'v9n8Lingo',
    webPreferences: hardenedWebPreferences('../preload/index.js'),
  })

  win.once('ready-to-show', () => win.show())
  harden(win) // invariants 1 & 6, shared with the popup so they cannot drift

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    void win.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    void win.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

app.whenReady().then(() => {
  electronApp.setAppUserModelId('com.v9n8lingo.app')

  // Create the local storage boundary before anything could read/write it;
  // whenReady guarantees userData is valid, first run creates it, relaunch is a no-op.
  ensureLingoRoot()

  session.defaultSession.webRequest.onHeadersReceived((details, cb) => {
    cb({
      responseHeaders: {
        ...details.responseHeaders,
        'Content-Security-Policy': [contentSecurityPolicy()],
      },
    })
  })

  app.on('browser-window-created', (_e, window) => optimizer.watchWindowShortcuts(window))

  registerIpc()

  // Popup → main: request-close (one-way). The ONLY inbound popup channel; no
  // arg, no round-trip (invariant 2/3).
  ipcMain.on(POPUP_CLOSE, () => closePopup())

  createWindow()

  // FR-H1 — register the persisted global selection shortcut so it fires even
  // when the window is unfocused/closed (main owns it, not the renderer).
  registerSelectionShortcut(getSelectionShortcut())

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

// Release every global accelerator on quit so nothing leaks past the app.
app.on('will-quit', () => globalShortcut.unregisterAll())

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
