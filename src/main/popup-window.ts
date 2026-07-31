import { join } from 'node:path'
import { BrowserWindow, screen } from 'electron'
import { is } from '@electron-toolkit/utils'
import { POPUP_STATE } from '@shared/popup-ipc'
import type { PopupState } from '@shared/ipc'
import { harden, hardenedWebPreferences } from './window'

// The single, reusable result popup (H-popup). Frameless, near-cursor, its own
// least-privilege preload (popupApi only — never window.api, invariant 2). CSP is
// inherited from session.defaultSession (index.ts), so no CSP is set here.

const POPUP_WIDTH = 380
const POPUP_HEIGHT = 260
const CURSOR_OFFSET = 12

let popup: BrowserWindow | null = null
// The latest state, pushed once the renderer has loaded (avoids a load race).
let pendingState: PopupState | null = null

function createPopup(): BrowserWindow {
  const win = new BrowserWindow({
    width: POPUP_WIDTH,
    height: POPUP_HEIGHT,
    show: false,
    frame: false, // H2 — frameless
    resizable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    webPreferences: hardenedWebPreferences('../preload/popup.js'),
  })

  harden(win) // invariant 6 — same navigation lockdown as the main window
  win.on('closed', () => {
    popup = null
  })
  // FR-H5 — losing focus dismisses the popup (kept alive for reuse).
  win.on('blur', () => win.hide())
  win.webContents.on('did-finish-load', () => {
    if (pendingState) win.webContents.send(POPUP_STATE, pendingState)
  })

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    void win.loadURL(`${process.env['ELECTRON_RENDERER_URL']}/popup.html`)
  } else {
    void win.loadFile(join(__dirname, '../renderer/popup.html'))
  }
  return win
}

function positionNearCursor(win: BrowserWindow): void {
  const point = screen.getCursorScreenPoint()
  const { workArea } = screen.getDisplayNearestPoint(point)
  const [width, height] = win.getSize()
  // Clamp inside the target display's work area so the popup never spawns
  // off-screen or across a monitor seam (OQ-H4).
  const x = Math.min(Math.max(point.x + CURSOR_OFFSET, workArea.x), workArea.x + workArea.width - width)
  const y = Math.min(Math.max(point.y + CURSOR_OFFSET, workArea.y), workArea.y + workArea.height - height)
  win.setPosition(Math.round(x), Math.round(y))
}

function push(state: PopupState): void {
  pendingState = state
  if (popup && !popup.webContents.isLoading()) popup.webContents.send(POPUP_STATE, state)
}

export function showPopupNearCursor(state: PopupState): void {
  if (!popup) popup = createPopup()
  positionNearCursor(popup)
  push(state)
  popup.show()
}

export function updatePopup(state: PopupState): void {
  push(state)
}

export function closePopup(): void {
  popup?.hide()
}
